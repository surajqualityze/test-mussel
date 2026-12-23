// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Project existing append-only records. Never serialize whole users, sessions, or credentials.
import type { PaymentId } from "@/types/primitives";
import { noticeGroups, type ActivityService, type AdminActivity, type DeskNotice, type NoticeGroup } from "@/services/contracts/admin-activity";
import type { IsoDate, IsoInstant, UserId } from "@/types/primitives";
import type { Expense } from "@/types/domain/expenses";
import { addDays, gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import type { Actor, Runtime } from "../runtime/context";
import type { DemoData } from "../store/records";

function notices(d: DemoData, a: Actor) {
  const items: DeskNotice[] = [];
  const push = (group: NoticeGroup, day: IsoDate, key: string, heading: string, message: string, href: string) => {
    if (!a.user.deskMuted?.includes(group)) items.push({ key, group, day, heading, message, href, read: !!a.user.deskReads?.includes(key) });
  };
  for (const p of d.payments) {
    if (p.kind !== "reversal") continue;
    const previous = d.payments.find((row) => row.id === p.reversesPaymentId);
    push(
      "Payments",
      gymDate(p.createdAt),
      p.id,
      "Payment reversed · " + (previous?.receiptNumber ?? "Payment"),
      p.reason ?? "See payment history",
      "/admin/payments?view=history",
    );
  }
  for (const l of d.leads) {
    if (l.status === "lost" || l.status === "converted") continue;
    if (l.followUpOn && l.followUpOn <= a.today)
      push("Leads", l.followUpOn, l.id + l.followUpOn, "Follow-up due · " + l.fullName, l.followUpOn, "/admin/leads?lead=" + l.id);
    else if (l.source === "website" && l.status === "new")
      push("Leads", gymDate(l.createdAt), l.id, "New website lead · " + l.fullName, l.type.replace("_", " "), "/admin/leads?lead=" + l.id);
  }
  const last = addDays(a.today, d.settings.expiringSoonDays - 1);
  for (const m of d.memberships) {
    if (
      m.cancelledAt ||
      m.effectiveEndDate < a.today ||
      m.effectiveEndDate > last ||
      m.startDate > a.today ||
      d.memberships.some((other) => other.memberId === m.memberId && !other.cancelledAt && other.startDate > m.effectiveEndDate)
    )
      continue;
    const member = d.members.find((row) => row.id === m.memberId);
    if (!member || member.status !== "active" || member.anonymizedAt || member.isTest) continue;
    push(
      "Memberships",
      a.today,
      m.id + m.effectiveEndDate,
      "Membership ending · " + member.fullName,
      m.planSnapshot.name + " · " + m.effectiveEndDate,
      "/admin/members/profile?member=" + m.memberId + "&tab=Membership",
    );
  }
  for (const user of d.users) {
    for (const r of user.membershipRequests ?? [])
      push(
        "Requests",
        a.today,
        r.id + r.kind + JSON.stringify(r).length,
        "Membership request · " + user.fullName,
        r.kind,
        "/admin/memberships/requests",
      );
  }
  const closed = new Map<string, number>();
  for (const s of d.sessions) if (s.status === "auto_closed") closed.set(s.gymDate, 1 + (closed.get(s.gymDate) ?? 0));
  for (const [date, count] of [...closed].sort().reverse().slice(0, 30))
    push("Attendance", date as IsoDate, "closed" + date + count, count + (count === 1 ? " visit" : " visits") + " auto-closed", date, "/admin/attendance?view=history");
  return items.sort((x, y) => y.day.localeCompare(x.day));
}

function history(d: DemoData) {
  const rows: AdminActivity[] = [];
  const names = new Map(d.users.map((u) => [u.id, u.fullName]));
  const members = new Map(d.members.map((m) => [m.id, m.fullName + " · " + m.memberCode]));
  const actor = (id: UserId | null) => (id ? (names.get(id) ?? "Former staff") : "System");
  const roles = new Map(d.staff.map((s) => [s.userId, s.role]));
  const fields = (e: Expense) => ({
    amount: e.amount,
    vendor: e.vendor,
    method: e.method,
    date: e.spentOn,
    category: d.expenseBook?.categories.find((c) => c.id === e.categoryId)?.name ?? null,
    status: e.voidedAt ? "Voided" : "Recorded",
  });
  function add(
    group: string,
    key: string,
    at: IsoInstant,
    who: UserId | null,
    action: string,
    record: string,
    rest: Partial<AdminActivity> = {},
  ) {
    rows.push({ group, key: group + key, at, actor: actor(who), role: (who && roles.get(who)) ?? null, action, record, ...rest });
  }
  for (const user of d.users) {
    user.deskOperations?.forEach((entry, index) =>
      add(
        entry.kind === "export" ? "Reports" : "Payments",
        user.id + "op" + index,
        entry.at,
        user.id,
        entry.kind === "export" ? "CSV export" : "Reference checked",
        entry.kind === "checked" ? (d.payments.find((p) => p.id === entry.record)?.receiptNumber ?? entry.record) : entry.record,
      ),
    );
    user.accountEvents?.forEach((e, i) =>
      add(roles.has(user.id) ? "Staff" : "Members", user.id + i, e.at, e.actor, e.action, user.fullName, { reason: e.reason }),
    );
    user.requestDecisions?.forEach((e, i) =>
      add("Requests", user.id + i, e.at, e.actor, e.request.kind + (e.approve ? " approved" : " declined"), user.fullName, {
        reason: e.reason,
      }),
    );
  }
  for (const p of d.payments) {
    const original = p.reversesPaymentId ? d.payments.find((v) => v.id === p.reversesPaymentId) : null;
    add(
      "Payments",
      p.id,
      p.createdAt,
      p.recordedBy,
      p.kind,
      [p.receiptNumber ?? original?.receiptNumber, members.get(p.memberId)].filter(Boolean).join(" · "),
      {
        reason: p.reason,
        before: original ? { status: "Recorded", amount: original.amount } : undefined,
        after: {
          status: original ? "Reversed" : p.kind,
          amount: original ? 0 : p.amount,
          method: p.method ?? original?.method ?? null,
        },
      },
    );
  }
  if (d.settings.updatedBy) add("Settings", "gym", d.settings.updatedAt, d.settings.updatedBy, "Settings updated", "Gym settings");
  for (const m of d.memberships) {
    const record = members.get(m.memberId) ?? "Membership";
    add("Memberships", m.id, m.createdAt, m.soldBy, m.renewedFromId ? "Renewed" : "Assigned", record, {
      after: { plan: m.planSnapshot.name, amount: m.finalPrice, start: m.startDate, end: m.endDate },
    });
    for (const e of d.membershipAdjustments.filter((e) => e.membershipId === m.id))
      add("Memberships", e.id, e.createdAt, e.createdBy, e.kind.replaceAll("_", " "), record, {
        reason: e.reason,
        after: { days: e.daysDelta, start: e.freezeStart, end: e.freezeEnd },
      });
  }
  for (const s of d.sessions) {
    const record = members.get(s.memberId) ?? "Visit";
    if (s.admittedByOverride)
      add("Attendance", s.id, s.checkInAt, s.checkedInBy, "Admission override", record, { reason: s.overrideReason });
    if (s.autoClosedAt) add("Attendance", s.id + "auto", s.autoClosedAt, null, "Auto-closed", record);
    for (const e of d.attendanceAdjustments.filter((e) => e.sessionId === s.id))
      add("Attendance", e.id, e.createdAt, e.actorUserId, e.kind.replaceAll("_", " "), record, { reason: e.reason });
  }
  d.coaching?.events.forEach((e, i) =>
    add("Personal training", String(i), e.at, e.actor, e.action, e.record, { reason: e.reason }),
  );
  const book = d.expenseBook;
  if (book) {
    for (const e of book.entries) {
      const first = book.edits.find((v) => v.before.id === e.id)?.before ?? e;
      add("Expenses", e.id, e.createdAt, e.recordedBy, "Recorded", first.vendor ?? "Expense", { after: fields(first) });
    }
    book.edits.forEach((e, i) =>
      add("Expenses", e.after.id + "-" + i, e.at, e.actor, e.after.voidedAt ? "Voided" : "Updated", e.after.vendor ?? "Expense", {
        reason: e.reason,
        before: fields(e.before),
        after: fields(e.after),
      }),
    );
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

export function createActivity(rt: Runtime): ActivityService {
  return {
    async checked(gym) {
      await rt.enter();
      rt.need(rt.actor(gym), "payments.view_all");
      return rt
        .data()
        .users.flatMap((u) => (u.deskOperations ?? []).filter((o) => o.kind === "checked").map((o) => o.record as PaymentId));
    },
    async reconcile(gym, ids) {
      await rt.enter();
      const actor = rt.actor(gym);
      rt.need(actor, "payments.view_all");
      rt.write((d) => {
        rt.sameGym(d, gym);
        const user = d.users.find((u) => u.id === actor.user.id);
        if (!user || !Array.isArray(ids) || !ids.length) fail("VALIDATION");
        for (const id of new Set(ids)) {
          const p = d.payments.find((row) => row.id === id);
          if (!p || p.kind !== "payment" || p.method !== "upi" || d.payments.some((row) => row.reversesPaymentId === id))
            fail("VALIDATION");
          if (d.users.some((u) => u.deskOperations?.some((o) => o.kind === "checked" && o.record === id))) continue;
          (user.deskOperations ??= []).push({ kind: "checked", record: id, at: actor.now });
        }
      });
    },
    async recordExport(gym, name) {
      await rt.enter();
      const a = rt.actor(gym);
      rt.need(a, "reports.financial");
      if (!["Payments", "Business overview", "Memberships", "Attendance", "Expenses", "Leads", "Members"].includes(name)) fail("VALIDATION");
      rt.write((d) => {
        rt.sameGym(d, gym);
        const user = d.users.find((u) => u.id === a.user.id);
        if (!user) fail("NOT_FOUND");
        (user.deskOperations ??= []).push({ kind: "export", record: name, at: a.now });
      });
    },
    async history(gym) {
      await rt.enter();
      rt.need(rt.actor(gym), "audit.view");
      return history(rt.data());
    },
    async notices(gym) {
      await rt.enter();
      const a = rt.actor(gym);
      rt.need(a, "announcements.manage");
      return notices(rt.data(), a);
    },
    async muted(gym) {
      await rt.enter();
      const a = rt.actor(gym);
      rt.need(a, "announcements.manage");
      return [...(a.user.deskMuted ?? [])];
    },
    async mute(gym, groups) {
      await rt.enter();
      const a = rt.actor(gym);
      rt.need(a, "announcements.manage");
      if (!Array.isArray(groups) || groups.some((g) => !noticeGroups.includes(g))) fail("VALIDATION");
      rt.write((d) => {
        rt.sameGym(d, gym);
        const user = d.users.find((u) => u.id === a.user.id);
        if (!user) fail("NOT_FOUND");
        user.deskMuted = [...new Set(groups)];
      });
    },
    async read(gym, keys, unread = false) {
      await rt.enter();
      const a = rt.actor(gym);
      rt.need(a, "announcements.manage");
      rt.write((d) => {
        rt.sameGym(d, gym);
        const user = d.users.find((u) => u.id === a.user.id);
        if (!user) fail("NOT_FOUND");
        const allowed = new Set(notices(d, a).map((n) => n.key));
        if (!Array.isArray(keys) || keys.some((k) => !allowed.has(k))) fail("VALIDATION");
        user.deskReads = unread ? (user.deskReads ?? []).filter((k) => !keys.includes(k)) : [...new Set([...(user.deskReads ?? []), ...keys])];
      });
    },
  };
}
