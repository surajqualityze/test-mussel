// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B),
// where these are primary keys, unique indexes and foreign keys.
//
// Integrity of a whole demo dataset whose records already passed the strict record schemas
// (C-57, F2e): unique ids and codes, every reference pointing at a record that exists, everything
// belonging to this gym, and counters that cover what was issued. The business rules (term
// arithmetic, balances, credits) are `checkDemoInvariants`, which stays as approved in F2c.
// Nothing here repairs data; it only reports.

import type { DemoData } from "./records";

export interface DemoProblem {
  /** Where, e.g. `payments[12].membershipId`; empty for the dataset as a whole. */
  path: string;
  message: string;
  /** The spec rule, when there is one (MM-7, PY-7, BR-2 …). */
  rule?: string;
}

type Table = Exclude<keyof DemoData, "gym" | "settings" | "counters">;

export function checkIntegrity(data: DemoData): DemoProblem[] {
  const problems: DemoProblem[] = [];
  const say = (path: string, message: string, rule?: string) => problems.push(rule ? { path, message, rule } : { path, message });

  /** Index a table by a key, reporting duplicates. */
  function unique<T>(table: Table, rows: readonly T[], keyOf: (row: T) => string | number | null, what = "id"): Set<string> {
    const seen = new Map<string, number>();
    rows.forEach((row, i) => {
      const raw = keyOf(row);
      if (raw === null) return;
      const k = String(raw);
      const first = seen.get(k);
      if (first === undefined) seen.set(k, i);
      else say(`${table}[${i}].${what}`, `duplicate ${what} "${k}" (also ${table}[${first}])`);
    });
    return new Set(seen.keys());
  }

  // Unique keys ----------------------------------------------------------------------------------
  const users = unique("users", data.users, (u) => u.id);
  unique("users", data.users, (u) => u.email.toLowerCase(), "email");
  const members = unique("members", data.members, (m) => m.id);
  unique("members", data.members, (m) => m.memberCode, "memberCode");
  const qr = unique("qrCredentials", data.qrCredentials, (q) => q.id);
  unique("qrCredentials", data.qrCredentials, (q) => q.token, "token");
  const plans = unique("plans", data.plans, (p) => p.id);
  const discounts = unique("planDiscounts", data.planDiscounts, (d) => d.id);
  const memberships = unique("memberships", data.memberships, (m) => m.id);
  const adjustments = unique("membershipAdjustments", data.membershipAdjustments, (a) => a.id);
  const payments = unique("payments", data.payments, (p) => p.id);
  unique("payments", data.payments, (p) => p.receiptNumber, "receiptNumber");
  unique("scanEvents", data.scanEvents, (e) => e.id);
  const sessions = unique("sessions", data.sessions, (s) => s.id);
  unique("attendanceAdjustments", data.attendanceAdjustments, (a) => a.id);
  const devices = unique("scannerDevices", data.scannerDevices, (d) => d.id);
  const leads = unique("leads", data.leads, (l) => l.id);
  unique("leadActivities", data.leadActivities, (a) => a.id);
  unique("idempotency", data.idempotency, (r) => r.key, "key");
  // Workouts (C-65). Nested rows are unique across the whole table, as their database ids are.
  const categories = unique("workoutCategories", data.workoutCategories, (c) => c.id);
  unique("workoutCategories", data.workoutCategories, (c) => `${c.gymId ?? "global"}|${c.slug}`, "slug");
  const exercises = unique("exercises", data.exercises, (e) => e.id);
  unique("exercises", data.exercises, (e) => `${e.gymId ?? "global"}|${e.slug}`, "slug"); // WL validation: unique slug per scope
  const templates = unique("workoutTemplates", data.workoutTemplates, (t) => t.id);
  unique("workoutTemplates", data.workoutTemplates.flatMap((t) => t.exercises), (x) => x.id, "template exercise id");
  unique("workoutPlans", data.workoutPlans, (p) => p.id);
  const planDays = unique("workoutPlans", data.workoutPlans.flatMap((p) => p.days), (d) => d.id, "plan day id");
  unique("workoutSessions", data.workoutSessions, (w) => w.id);
  const logs = data.workoutSessions.flatMap((w) => w.exercises);
  const sets = logs.flatMap((l) => l.sets);
  // `client_id` is unique per table (DATABASE-SCHEMA §8): sessions, exercise logs and set logs.
  unique("workoutSessions", data.workoutSessions, (w) => w.clientId, "clientId");
  unique("workoutSessions", logs, (l) => l.id, "exercise log id");
  unique("workoutSessions", logs, (l) => l.clientId, "exercise log clientId");
  unique("workoutSessions", sets, (x) => x.id, "set log id");
  unique("workoutSessions", sets, (x) => x.clientId, "set log clientId");
  unique("staff", data.staff, (s) => `${s.userId}|${s.role}`, "userId and role");
  unique("hours", data.hours, (h) => h.weekday, "weekday");
  unique("overrides", data.overrides, (o) => o.date, "date");

  // References -----------------------------------------------------------------------------------
  /** A reference must name an existing record; null is allowed only where the field is nullable. */
  const ref = (path: string, value: string | null, target: Set<string>, what: string) => {
    if (value !== null && !target.has(value)) say(path, `refers to a ${what} that doesn't exist (${value})`);
  };
  const gymId = data.gym.id;
  const ownGym = (path: string, value: string) => {
    if (value !== gymId) say(path, `belongs to another gym (${value})`);
  };

  ownGym("settings.gymId", data.settings.gymId);
  ref("settings.featuredPlanId", data.settings.featuredPlanId, plans, "plan");
  ref("settings.updatedBy", data.settings.updatedBy, users, "user");

  data.users.forEach((u, i) => {
    ref(`users[${i}].memberId`, u.memberId, members, "member");
    const member = u.memberId ? data.members.find((m) => m.id === u.memberId) : undefined;
    if (member && member.userId !== u.id) say(`users[${i}].memberId`, "points at a member whose account is someone else", "MM-7");
  });
  data.staff.forEach((s, i) => {
    ownGym(`staff[${i}].gymId`, s.gymId);
    ref(`staff[${i}].userId`, s.userId, users, "user");
  });
  const memberCode = new RegExp(`^${data.settings.memberCodePrefix.replace(/[^A-Z0-9]/g, "")}-(\\d{5,})$`);
  data.members.forEach((m, i) => {
    ownGym(`members[${i}].gymId`, m.gymId);
    ref(`members[${i}].userId`, m.userId, users, "user");
    ref(`members[${i}].leadId`, m.leadId, leads, "lead");
    ref(`members[${i}].createdBy`, m.createdBy, users, "user");
    const user = m.userId ? data.users.find((u) => u.id === m.userId) : undefined;
    if (user && user.memberId !== m.id) say(`members[${i}].userId`, "points at an account that belongs to another member");
    const code = memberCode.exec(m.memberCode);
    if (!code) say(`members[${i}].memberCode`, `doesn't use the gym's member code prefix "${data.settings.memberCodePrefix}"`, "C-13");
    else if (Number(code[1]) > (data.counters.member ?? 0)) say(`members[${i}].memberCode`, "is beyond the member counter", "C-13");
    // C-87 allows a gym-issued account to skip the optional phone.
    if (m.phone === null && m.anonymizedAt === null && !user?.onboarding && !user?.privacyConsentAt) say(`members[${i}].phone`, "is missing, but the member isn't anonymised", "MM-7");
  });
  const activeQr = new Map<string, number>();
  data.qrCredentials.forEach((q, i) => {
    ref(`qrCredentials[${i}].memberId`, q.memberId, members, "member");
    ref(`qrCredentials[${i}].createdBy`, q.createdBy, users, "user");
    ref(`qrCredentials[${i}].revokedBy`, q.revokedBy, users, "user");
    if (q.isActive && q.revokedAt !== null) say(`qrCredentials[${i}].revokedAt`, "an active QR can't have been revoked");
    if (!q.isActive && q.revokedAt === null) say(`qrCredentials[${i}].revokedAt`, "an inactive QR must say when it was revoked");
    if (q.isActive) {
      const first = activeQr.get(q.memberId);
      if (first !== undefined) say(`qrCredentials[${i}].isActive`, `a second active QR for the member (also qrCredentials[${first}])`, "A-21");
      else activeQr.set(q.memberId, i);
    }
  });
  // A-21: exactly one active QR per member; anonymisation revokes it (MM-7).
  data.members.forEach((m, i) => {
    if (m.anonymizedAt === null && !activeQr.has(m.id)) say(`members[${i}]`, "has no active QR credential", "A-21");
  });
  data.plans.forEach((p, i) => ownGym(`plans[${i}].gymId`, p.gymId));
  data.planDiscounts.forEach((d, i) => ref(`planDiscounts[${i}].planId`, d.planId, plans, "plan"));
  data.memberships.forEach((m, i) => {
    ownGym(`memberships[${i}].gymId`, m.gymId);
    ref(`memberships[${i}].memberId`, m.memberId, members, "member");
    ref(`memberships[${i}].planId`, m.planId, plans, "plan");
    ref(`memberships[${i}].renewedFromId`, m.renewedFromId, memberships, "membership");
    ref(`memberships[${i}].soldBy`, m.soldBy, users, "user");
    ref(`memberships[${i}].cancelledBy`, m.cancelledBy, users, "user");
    ref(`memberships[${i}].discount.presetId`, m.discount?.presetId ?? null, discounts, "preset discount");
  });
  data.membershipAdjustments.forEach((a, i) => {
    ref(`membershipAdjustments[${i}].membershipId`, a.membershipId, memberships, "membership");
    ref(`membershipAdjustments[${i}].relatedAdjustmentId`, a.relatedAdjustmentId, adjustments, "adjustment");
    ref(`membershipAdjustments[${i}].createdBy`, a.createdBy, users, "user");
  });
  const receiptNumber = new RegExp(`^${data.settings.receiptPrefix.replace(/[^A-Z0-9]/g, "")}/`);
  data.payments.forEach((p, i) => {
    ownGym(`payments[${i}].gymId`, p.gymId);
    ref(`payments[${i}].memberId`, p.memberId, members, "member");
    ref(`payments[${i}].membershipId`, p.membershipId, memberships, "membership");
    ref(`payments[${i}].reversesPaymentId`, p.reversesPaymentId, payments, "payment");
    ref(`payments[${i}].reversedByPaymentId`, p.reversedByPaymentId, payments, "payment");
    ref(`payments[${i}].recordedBy`, p.recordedBy, users, "user");
    if (p.receiptNumber !== null && !receiptNumber.test(p.receiptNumber)) say(`payments[${i}].receiptNumber`, `doesn't use the receipt prefix "${data.settings.receiptPrefix}"`, "PY-7");
    if (p.reversedByPaymentId !== null) {
      const reversal = data.payments.find((x) => x.id === p.reversedByPaymentId);
      if (reversal && reversal.reversesPaymentId !== p.id) say(`payments[${i}].reversedByPaymentId`, "names a payment that doesn't reverse this one", "PY-5");
    }
  });
  data.scanEvents.forEach((e, i) => {
    ownGym(`scanEvents[${i}].gymId`, e.gymId);
    ref(`scanEvents[${i}].actorUserId`, e.actorUserId, users, "user");
    ref(`scanEvents[${i}].deviceId`, e.deviceId, devices, "scanner device");
    ref(`scanEvents[${i}].credentialId`, e.credentialId, qr, "QR credential");
    ref(`scanEvents[${i}].memberId`, e.memberId, members, "member");
    ref(`scanEvents[${i}].sessionId`, e.sessionId, sessions, "session");
  });
  data.sessions.forEach((s, i) => {
    ownGym(`sessions[${i}].gymId`, s.gymId);
    ref(`sessions[${i}].memberId`, s.memberId, members, "member");
    ref(`sessions[${i}].checkedInBy`, s.checkedInBy, users, "user");
    ref(`sessions[${i}].checkedOutBy`, s.checkedOutBy, users, "user");
  });
  data.dailyCredits.forEach((c, i) => {
    ownGym(`dailyCredits[${i}].gymId`, c.gymId);
    ref(`dailyCredits[${i}].memberId`, c.memberId, members, "member");
    ref(`dailyCredits[${i}].firstSessionId`, c.firstSessionId, sessions, "session");
  });
  data.attendanceAdjustments.forEach((a, i) => {
    ref(`attendanceAdjustments[${i}].sessionId`, a.sessionId, sessions, "session");
    ref(`attendanceAdjustments[${i}].actorUserId`, a.actorUserId, users, "user");
  });
  data.scannerDevices.forEach((d, i) => ownGym(`scannerDevices[${i}].gymId`, d.gymId));
  data.leads.forEach((l, i) => {
    ownGym(`leads[${i}].gymId`, l.gymId);
    ref(`leads[${i}].interestedPlanId`, l.interestedPlanId, plans, "plan");
    ref(`leads[${i}].assignedTo`, l.assignedTo, users, "user");
    ref(`leads[${i}].convertedMemberId`, l.convertedMemberId, members, "member");
  });
  data.leadActivities.forEach((a, i) => {
    ref(`leadActivities[${i}].leadId`, a.leadId, leads, "lead");
    ref(`leadActivities[${i}].actorUserId`, a.actorUserId, users, "user");
  });
  /** Library rows are global (no gym) or this gym's (WL-1). */
  const globalOrOwn = (path: string, value: string | null) => {
    if (value !== null) ownGym(path, value);
  };
  data.workoutCategories.forEach((c, i) => globalOrOwn(`workoutCategories[${i}].gymId`, c.gymId));
  data.exercises.forEach((e, i) => {
    globalOrOwn(`exercises[${i}].gymId`, e.gymId);
    ref(`exercises[${i}].categoryId`, e.categoryId, categories, "workout category");
  });
  data.workoutTemplates.forEach((t, i) => {
    ownGym(`workoutTemplates[${i}].gymId`, t.gymId);
    ref(`workoutTemplates[${i}].createdBy`, t.createdBy, users, "user");
    ref(`workoutTemplates[${i}].ownerMemberId`, t.ownerMemberId, members, "member");
    t.exercises.forEach((x, j) => ref(`workoutTemplates[${i}].exercises[${j}].exerciseId`, x.exerciseId, exercises, "exercise"));
  });
  data.workoutPlans.forEach((p, i) => {
    ownGym(`workoutPlans[${i}].gymId`, p.gymId);
    ref(`workoutPlans[${i}].memberId`, p.memberId, members, "member");
    ref(`workoutPlans[${i}].assignedBy`, p.assignedBy, users, "user");
    p.days.forEach((d, j) => ref(`workoutPlans[${i}].days[${j}].templateId`, d.templateId, templates, "workout template"));
  });
  data.workoutSessions.forEach((w, i) => {
    ownGym(`workoutSessions[${i}].gymId`, w.gymId);
    ref(`workoutSessions[${i}].memberId`, w.memberId, members, "member");
    ref(`workoutSessions[${i}].templateId`, w.templateId, templates, "workout template");
    ref(`workoutSessions[${i}].planDayId`, w.planDayId, planDays, "plan day");
    w.exercises.forEach((l, j) => ref(`workoutSessions[${i}].exercises[${j}].exerciseId`, l.exerciseId, exercises, "exercise"));
  });

  // The gym as a whole ---------------------------------------------------------------------------
  // Every weekday needs its hours: scanning and auto-checkout look them up (BR-7).
  for (let day = 1; day <= 7; day++) if (!data.hours.some((h) => h.weekday === day)) say("hours", `has no hours for weekday ${day}`, "BR-7");
  for (const [i, h] of data.hours.entries()) if (!h.isClosed && h.closesAt <= h.opensAt) say(`hours[${i}]`, "closes before it opens", "C-04");
  for (const [i, o] of data.overrides.entries()) if (!o.isClosed && o.closesAt <= o.opensAt) say(`overrides[${i}]`, "closes before it opens", "C-04");
  // Somebody must be able to run the gym, or the demo can't be signed into as staff.
  const owners = data.staff.filter((s) => s.role === "owner" && s.isActive && users.has(s.userId));
  if (owners.length === 0) say("staff", "has no active owner");
  if ((data.counters.member ?? 0) < data.members.length) say("counters.member", "is lower than the number of members", "C-13");

  if (data.expenseBook) {
    const { categories, entries, edits } = data.expenseBook;
    const ids = unique("expenseBook", categories, c => c.id);
    const records = unique("expenseBook", entries, e => e.id);
    if (categories.some(c => c.gymId !== data.gym.id)) say("expenseBook.categories", "Wrong gym");
    for (const entry of entries) {
      if (entry.gymId !== data.gym.id || !ids.has(entry.categoryId) || !users.has(entry.recordedBy) ||
        (entry.voidedBy && !users.has(entry.voidedBy)) || !!entry.voidedAt !== !!entry.voidedBy || !!entry.voidedAt !== !!entry.voidReason)
        say("expenseBook.entries", "Invalid expense reference or void");
    }
    for (const edit of edits) {
      if (!records.has(edit.before.id) || edit.after.id !== edit.before.id || !users.has(edit.actor) ||
        edit.before.gymId !== data.gym.id || edit.after.gymId !== data.gym.id) say("expenseBook.edits", "Invalid edit");
    }
  }
  return problems;
}
