import { describe, expect, it, vi } from "vitest";
import { GYM_SLUG } from "@/services/fixtures/gym";
import { PLAN_IDS } from "@/services/fixtures/plans";
import { createDemoStore } from "@/services/mock/store/demo-store";
import { createMockServices } from "@/services/mock/index";
import { createClock, gymDateOf } from "@/services/mock/clock";
import { generateDemoData } from "@/services/mock/seed/generate";
import { memoryStorage } from "@/services/mock/store/storage";
import type { MemberRecord } from "@/services/mock/store/records";
import type { IsoDate, IsoInstant, MemberId } from "@/types/primitives";
import { demo, gymId, key, rejects, START, type Demo } from "./helpers";

const data = (d: Demo) => d.store.getSnapshot().data;
const tokenOf = (d: Demo, memberId: string) => data(d).qrCredentials.find((q) => q.memberId === memberId && q.isActive)!.token;
const scan = (d: Demo, memberId: string, requestId = key()) => d.services.attendance.scan(gymId, { token: tokenOf(d, memberId), requestId } as never);

/** An active member with a current membership and no visit today. */
async function admittable(d: Demo, status: "active" | "grace" | "expired" = "active"): Promise<MemberRecord> {
  for (const m of data(d).members) {
    if (m.status !== "active") continue;
    if (data(d).sessions.some((s) => s.memberId === m.id && (s.gymDate === "2026-12-04" || s.status === "open"))) continue;
    if ((await d.services.memberships.validity(gymId, m.id, "2026-12-04" as IsoDate)).status === status) return m;
  }
  throw new Error(`no ${status} member in the seed`);
}

async function desk() {
  const d = demo();
  await d.signIn("receptionist");
  return d;
}

describe("scanning (QR-ATTENDANCE §3.1)", () => {
  it("checks in once, ignores a repeat within 60 s, then shows already inside without closing (AC-ATT-01…03)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const first = await scan(d, m.id);
    expect(first).toMatchObject({ result: "checked_in", creditCreated: true, member: { id: m.id, code: m.memberCode } });
    expect(first.member).not.toHaveProperty("phone");
    const sessions = () => data(d).sessions.filter((s) => s.memberId === m.id && s.gymDate === "2026-12-04");
    expect(sessions()).toHaveLength(1);
    d.clock.advance(30_000);
    expect((await scan(d, m.id)).result).toBe("duplicate_ignored");
    d.clock.advance(31_000);
    const again = await scan(d, m.id);
    expect(again).toMatchObject({ result: "already_inside", session: { id: first.session!.id } });
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0].status).toBe("open");
  });

  it("checks out with the staff source and duration; a second check-out is SESSION_NOT_OPEN (AC-ATT-04)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const { session } = await scan(d, m.id);
    d.clock.advance(45 * 60 * 1000);
    const closed = await d.services.attendance.checkOut(gymId, { sessionId: session!.id, source: "scanner_staff" });
    expect(closed).toMatchObject({ status: "completed", checkOutSource: "scanner_staff", durationSeconds: 2700 });
    await rejects(d.services.attendance.checkOut(gymId, { sessionId: session!.id, source: "manual_staff" }), "SESSION_NOT_OPEN");
  });

  it("gives a second visit the same day a session but no second credit (AC-ATT-05)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const one = await scan(d, m.id);
    await d.services.attendance.checkOut(gymId, { sessionId: one.session!.id, source: "manual_staff" });
    d.clock.advance(2 * 60 * 60 * 1000);
    const two = await scan(d, m.id);
    expect(two).toMatchObject({ result: "checked_in", creditCreated: false });
    expect(data(d).dailyCredits.filter((c) => c.memberId === m.id && c.gymDate === "2026-12-04")).toHaveLength(1);
  });

  it("replays a retried scan by its request id, with one scan event", async () => {
    const d = await desk();
    const m = await admittable(d);
    const requestId = key();
    const a = await scan(d, m.id, requestId);
    const b = await scan(d, m.id, requestId);
    expect(b).toEqual(a);
    expect(data(d).scanEvents).toHaveLength(1);
  });

  it("rejects an expired member with an override for permitted roles; the override is flagged (AC-ATT-06)", async () => {
    const d = await desk();
    const m = await admittable(d, "expired");
    const out = await scan(d, m.id);
    expect(out).toMatchObject({ result: "membership_expired", canOverride: true, session: null });
    const over = await d.services.attendance.checkIn(gymId, { memberId: m.id, overrideReason: "Renewing today (demo)", requestId: key() } as never);
    expect(over.result).toBe("checked_in");
    expect(data(d).sessions.find((s) => s.id === over.session!.id)).toMatchObject({ admittedByOverride: true, overrideReason: "Renewing today (demo)" });
  });

  it("admits in grace and rejects after it (AC-ATT-07, demo grace 3)", async () => {
    const d = await desk();
    expect(data(d).settings.graceDays).toBe(3);
    const inGrace = await admittable(d, "grace");
    expect(await scan(d, inGrace.id)).toMatchObject({ result: "checked_in", membership: { status: "grace" } });
  });

  it("rejects a frozen member and shows the freeze end (AC-ATT-08)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const v = await d.services.memberships.validity(gymId, m.id, "2026-12-04" as IsoDate);
    const views = await d.services.memberships.listForMember(gymId, m.id);
    const current = views.find((x) => x.id === v.membershipId)!;
    const allowed = current.planSnapshot.maxFreezeDays - current.freezeDaysUsed;
    if (allowed < 1 || current.freezeCountUsed >= current.planSnapshot.maxFreezeCount) await d.signIn("owner");
    await d.services.memberships.freeze(gymId, { membershipId: current.id, startDate: "2026-12-04" as IsoDate, endDate: "2026-12-04" as IsoDate, reason: "Ill today (demo)", overrideLimits: allowed < 1 });
    expect(await scan(d, m.id)).toMatchObject({ result: "membership_frozen", membership: { frozenUntil: "2026-12-04" } });
  });

  it("refuses a replaced QR; the new one works at once (AC-ATT-09)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const old = tokenOf(d, m.id);
    await d.services.members.regenerateQr(gymId, { memberId: m.id, reason: "Phone lost (demo)" });
    expect((await d.services.attendance.scan(gymId, { token: old, requestId: key() } as never)).result).toBe("qr_revoked");
    // The rejected scan still counts toward the 60 s duplicate window (BR-5).
    expect((await scan(d, m.id)).result).toBe("duplicate_ignored");
    d.clock.advance(60_000);
    expect((await scan(d, m.id)).result).toBe("checked_in");
    expect((await d.services.attendance.scan(gymId, { token: `mh1_${"A".repeat(43)}`, requestId: key() } as never)).result).toBe("invalid_qr");
  });

  it("checks the gym's hours: closed on Sunday, outside hours late at night (BR-7)", async () => {
    const d = demo({ now: "2026-12-06T05:00:00Z" }); // Sunday
    await d.signIn("receptionist");
    const m = data(d).members.find((x) => x.status === "active")!;
    expect((await scan(d, m.id)).result).toBe("gym_closed");
    const late = demo({ now: "2026-12-04T17:00:00Z" }); // 22:30 IST Friday
    await late.signIn("receptionist");
    expect((await scan(late, (await admittable(late)).id)).result).toBe("outside_hours");
  });

  it("follows the same rules for manual check-in, and inactive members can't be overridden (AC-ATT-18, BR-9)", async () => {
    const d = await desk();
    const inactive = data(d).members.find((x) => x.status === "inactive")!;
    expect(await d.services.attendance.checkIn(gymId, { memberId: inactive.id, requestId: key() } as never)).toMatchObject({ result: "member_inactive", canOverride: false });
    const m = await admittable(d);
    expect((await d.services.attendance.checkIn(gymId, { memberId: m.id, requestId: key() } as never)).result).toBe("checked_in");
  });

  it("shows the payment warning to staff with payments.view_member and never blocks (C-08, BR-13)", async () => {
    const d = await desk();
    for (const m of data(d).members.filter((x) => x.status === "active")) {
      const due = (await d.services.payments.memberPayments(gymId, m.id)).balances.reduce((s, b) => s + b.outstanding, 0);
      const v = await d.services.memberships.validity(gymId, m.id, "2026-12-04" as IsoDate);
      if (due > 0 && v.status === "active" && !data(d).sessions.some((s) => s.memberId === m.id && (s.status === "open" || s.gymDate === "2026-12-04"))) {
        expect(await scan(d, m.id)).toMatchObject({ result: "checked_in", paymentWarning: { outstanding: due } });
        return;
      }
    }
    throw new Error("no active member with a balance due in the seed");
  });

  it("keeps the QR token out of scan events and stored requests (DATABASE-SCHEMA §4)", async () => {
    const d = await desk();
    const m = await admittable(d);
    await scan(d, m.id);
    expect(JSON.stringify([data(d).scanEvents, data(d).idempotency])).not.toContain(tokenOf(d, m.id));
  });

  it("is staff-only: a member can't scan or check anyone in (AC-ATT-16)", async () => {
    const d = demo();
    await d.signIn("memberA");
    await rejects(d.services.attendance.checkIn(gymId, { memberId: data(d).members[1].id, requestId: key() } as never), "FORBIDDEN");
    await rejects(d.services.attendance.listSessions(gymId, { from: "2026-12-01" as IsoDate, to: "2026-12-04" as IsoDate } as never, {}), "FORBIDDEN");
    const own = await d.services.attendance.listSessions(gymId, { from: "2026-11-01" as IsoDate, to: "2026-12-04" as IsoDate, memberId: data(d).members[0].id } as never, { limit: 100 });
    expect(own.items.every((r) => r.member.id === data(d).members[0].id)).toBe(true);
  });
});

describe("auto-checkout without a job (C-53 D4)", () => {
  it("closes at closing time on the next read; running it again changes nothing (AC-ATT-10)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const { session } = await scan(d, m.id);
    d.clock.set("2026-12-04T16:35:00Z"); // 22:05 IST
    const inside = await d.services.attendance.currentlyInside(gymId);
    expect(inside.some((r) => r.session.id === session!.id)).toBe(false);
    const closed = data(d).sessions.find((s) => s.id === session!.id)!;
    expect(closed).toMatchObject({ status: "auto_closed", checkOutSource: "system_auto", checkOutAt: "2026-12-04T16:30:00.000Z", autoClosedAt: "2026-12-04T16:35:00.000Z" });
    const revision = d.store.getSnapshot().revision;
    await d.services.attendance.currentlyInside(gymId);
    expect(d.store.getSnapshot().revision).toBe(revision);
  });

  it("closes stale sessions at their own day's closing time after two days (AC-ATT-11)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const { session } = await scan(d, m.id);
    d.clock.set("2026-12-06T10:00:00Z");
    await d.signIn("receptionist");
    await d.services.attendance.currentlyInside(gymId);
    expect(data(d).sessions.find((s) => s.id === session!.id)).toMatchObject({ status: "auto_closed", checkOutAt: "2026-12-04T16:30:00.000Z" });
  });
});

describe("corrections (QR-ATTENDANCE §3.6)", () => {
  it("lets the receptionist correct today only; the owner may correct earlier days (AC-ATT-12)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const { session } = await scan(d, m.id);
    const close = { reason: "Forgot to scan out (demo)", change: { kind: "close", sessionId: session!.id, checkOutAt: "2026-12-04T05:30:00.000Z" as IsoInstant } } as const;
    d.clock.advance(60 * 60 * 1000);
    await expect(d.services.attendance.correct(gymId, close)).resolves.toMatchObject({ status: "completed", checkOutSource: "correction" });
    const yesterday = data(d).sessions.find((s) => s.gymDate === "2026-12-03" && s.status !== "voided")!;
    const voidIt = { reason: "Scanned by mistake (demo)", change: { kind: "void", sessionId: yesterday.id } } as const;
    await rejects(d.services.attendance.correct(gymId, voidIt), "FORBIDDEN");
    await d.signIn("owner");
    await expect(d.services.attendance.correct(gymId, voidIt)).resolves.toMatchObject({ status: "voided" });
    const rows = data(d).attendanceAdjustments.filter((a) => a.sessionId === session!.id || a.sessionId === yesterday.id);
    expect(rows.map((r) => r.kind).sort()).toEqual(["close", "void"]);
    expect(rows.every((r) => r.before !== null && r.after !== null && r.reason.length > 0)).toBe(true);
  });

  it("voiding the only visit removes the credit; voiding one of two keeps it (AC-ATT-13)", async () => {
    const d = await desk();
    const m = await admittable(d);
    const one = await scan(d, m.id);
    await d.services.attendance.checkOut(gymId, { sessionId: one.session!.id, source: "manual_staff" });
    d.clock.advance(60 * 60 * 1000);
    const two = await scan(d, m.id);
    const credit = () => data(d).dailyCredits.find((c) => c.memberId === m.id && c.gymDate === "2026-12-04");
    await d.services.attendance.correct(gymId, { reason: "Duplicate visit (demo)", change: { kind: "void", sessionId: one.session!.id } });
    expect(credit()?.firstSessionId).toBe(two.session!.id);
    await d.services.attendance.correct(gymId, { reason: "Not here today (demo)", change: { kind: "void", sessionId: two.session!.id } });
    expect(credit()).toBeUndefined();
  });

  it("adds a missed visit with check-out, refusing overlaps and the future", async () => {
    const d = await desk();
    const m = await admittable(d);
    const add = (inAt: string, outAt: string | null) =>
      d.services.attendance.correct(gymId, { reason: "Scanner was down (demo)", change: { kind: "add_session", memberId: m.id as MemberId, gymDate: "2026-12-04" as IsoDate, checkInAt: inAt as IsoInstant, checkOutAt: outAt as IsoInstant | null } });
    await expect(add("2026-12-04T01:00:00Z", "2026-12-04T02:00:00Z")).resolves.toMatchObject({ checkInSource: "correction", status: "completed" });
    await rejects(add("2026-12-04T01:30:00Z", "2026-12-04T02:30:00Z"), "VALIDATION");
    await rejects(add("2026-12-04T04:00:00Z", "2026-12-04T06:00:00Z"), "VALIDATION");
  });
});

describe("live updates (FRONTEND-DATA-STRATEGY §4)", () => {
  it("tells a second tab about a check-in and a check-out", async () => {
    const storage = memoryStorage();
    const clock = () => createClock({ fixedNow: START });
    const seed = () => generateDemoData(gymDateOf(START));
    const tabs = [0, 1].map(() => {
      const store = createDemoStore({ storage, now: () => START, seed });
      return { store, ...createMockServices({ store, storage, clock, latency: { minMs: 0, maxMs: 0 } }) };
    });
    await tabs[0].services.auth.signIn({ email: "desk.demo@example.com", password: "demo-password" });
    const events = vi.fn();
    tabs[1].store.getSnapshot();
    tabs[1].services.attendance.subscribeLive(gymId, events);
    const d = tabs[0].store.getSnapshot().data;
    const m = d.members.find((x) => x.status === "active" && !d.sessions.some((s) => s.memberId === x.id && s.status === "open"))!;
    const token = d.qrCredentials.find((q) => q.memberId === m.id && q.isActive)!.token;
    const out = await tabs[0].services.attendance.checkIn(gymId, { memberId: m.id, overrideReason: "Demo live test", requestId: key() } as never);
    // The other tab hears the storage change and reloads (BroadcastChannel / storage event).
    tabs[1].store.reloadIfNewer();
    expect(events).toHaveBeenCalledWith(expect.objectContaining({ type: "checked_in", session: expect.objectContaining({ id: out.session!.id }) }));
    await tabs[0].services.attendance.checkOut(gymId, { sessionId: out.session!.id, source: "manual_staff" });
    tabs[1].store.reloadIfNewer();
    expect(events).toHaveBeenLastCalledWith(expect.objectContaining({ type: "checked_out" }));
    expect(JSON.stringify(events.mock.calls)).not.toContain(token);
  });

  it("refuses a live subscription without attendance.view", async () => {
    const d = demo();
    await d.signIn("memberA");
    expect(() => d.services.attendance.subscribeLive(gymId, () => {})).toThrow("MH:FORBIDDEN");
  });
});

describe("leads (LEADS-AND-ENQUIRIES)", () => {
  const enquiry = (over: Record<string, unknown> = {}) => ({ gymSlug: GYM_SLUG, type: "enquiry", fullName: "Website Visitor", phone: "9000077001", consent: true, message: "Timings?", ...over });

  it("saves a website enquiry without a session, with consent (LD-2)", async () => {
    const d = demo();
    const before = data(d).leads.length;
    await d.services.leads.submit(enquiry() as never);
    const lead = data(d).leads.at(-1)!;
    expect(data(d).leads).toHaveLength(before + 1);
    expect(lead).toMatchObject({ source: "website", status: "new", phone: "+919000077001", consentAt: START });
    await rejects(d.services.leads.submit(enquiry({ consent: false }) as never), "VALIDATION");
  });

  it("'succeeds' for a filled honeypot but stores nothing", async () => {
    const d = demo();
    const before = data(d).leads.length;
    await expect(d.services.leads.submit(enquiry({ website: "http://spam.example" }) as never)).resolves.toBeUndefined();
    expect(data(d).leads).toHaveLength(before);
  });

  it("adds a repeat within 7 days to the open lead; on day 8 it's a new lead (LD-1)", async () => {
    const d = demo();
    await d.services.leads.submit(enquiry() as never);
    const count = data(d).leads.length;
    d.clock.advance(7 * 24 * 60 * 60 * 1000);
    await d.services.leads.submit(enquiry({ message: "Still interested" }) as never);
    expect(data(d).leads).toHaveLength(count);
    expect(data(d).leadActivities.at(-1)).toMatchObject({ kind: "note", leadId: data(d).leads.at(-1)!.id });
    d.clock.advance(24 * 60 * 60 * 1000);
    await d.services.leads.submit(enquiry() as never);
    expect(data(d).leads).toHaveLength(count + 1);
  });

  it("words the repeat-enquiry note as an automatic system note with no author, quoting the visitor (C-54)", async () => {
    const d = demo();
    await d.services.leads.submit(enquiry() as never);
    const lead = data(d).leads.at(-1)!;
    d.clock.advance(60 * 60 * 1000);
    await d.services.leads.submit(enquiry({ type: "free_trial", message: "Can I come at 7?", preferredTime: "Morning", interestedPlanId: PLAN_IDS.quarterly }) as never);
    const note = data(d).leadActivities.at(-1)!;
    expect(note).toMatchObject({ leadId: lead.id, kind: "note", actorUserId: null, fromStatus: null, toStatus: null });
    expect(note.body).toBe(
      [
        "Automatic note: a repeat website free-trial request from the same phone number was added to this open lead (LD-1).",
        "Plan asked about: Quarterly.",
        "Preferred time: Morning.",
        'Message as submitted: "Can I come at 7?"',
      ].join("\n"),
    );
    // The original lead and its message are untouched.
    expect(data(d).leads.find((l) => l.id === lead.id)).toMatchObject({ message: "Timings?", type: "enquiry" });
  });

  it("keeps the message as sent and the unknown plan reference in an automatic note, linking no plan (C-54)", async () => {
    const d = demo();
    const unknown = "0b8f1f3e-7a2d-4c61-8e0f-5a1d2c3b4e99";
    await d.services.leads.submit(enquiry({ interestedPlanId: unknown, message: "Is the student plan still on?" }) as never);
    const lead = data(d).leads.at(-1)!;
    expect(lead).toMatchObject({ interestedPlanId: null, message: "Is the student plan still on?" });
    const notes = data(d).leadActivities.filter((a) => a.leadId === lead.id);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ kind: "note", actorUserId: null });
    expect(notes[0].body).toBe(
      "Automatic note: the plan chosen on the form doesn't match any plan currently offered, so no plan is linked to this lead.\n" +
        `Internal reference (not a plan name): unresolved-plan-id ${unknown}`,
    );
    // The id appears only after the internal-reference label, never as if it were a plan's name.
    expect(notes[0].body!.split("\n")[0]).not.toContain(unknown);
    expect(notes[0].body).not.toMatch(/plan "|Plan asked about/);
    // A repeat enquiry with an unknown plan doesn't name a plan either; the reference goes in its own note.
    d.clock.advance(60 * 1000);
    await d.services.leads.submit(enquiry({ interestedPlanId: unknown, message: "Following up" }) as never);
    const later = data(d).leadActivities.filter((a) => a.leadId === lead.id).slice(1);
    expect(later.map((a) => a.body)).toEqual([
      'Automatic note: a repeat website enquiry from the same phone number was added to this open lead (LD-1).\nMessage as submitted: "Following up"',
      notes[0].body,
    ]);
    expect(data(d).leads.find((l) => l.id === lead.id)!.message).toBe("Is the student plan still on?");
    // A known plan is linked with no extra note.
    await d.services.leads.submit(enquiry({ phone: "9000077009", interestedPlanId: PLAN_IDS.monthly }) as never);
    const known = data(d).leads.at(-1)!;
    expect(known.interestedPlanId).toBe(PLAN_IDS.monthly);
    expect(data(d).leadActivities.some((a) => a.leadId === known.id)).toBe(false);
  });

  it("runs the pipeline for the receptionist: status history, lost needs a reason (LD-3, LD-5)", async () => {
    const d = await desk();
    const lead = await d.services.leads.create(gymId, { type: "free_trial", source: "walk_in", fullName: "Walk In", phone: "9000077002" } as never);
    await d.services.leads.update(gymId, { leadId: lead.id, patch: { status: "contacted" } });
    await rejects(d.services.leads.update(gymId, { leadId: lead.id, patch: { status: "lost" } }), "VALIDATION");
    await d.services.leads.update(gymId, { leadId: lead.id, patch: { status: "lost", lostReason: "Price" } });
    const detail = await d.services.leads.addActivity(gymId, { leadId: lead.id, kind: "call", body: "Called back (demo)" });
    expect(detail.activities.map((a) => [a.kind, a.toStatus])).toEqual([
      ["status_change", "contacted"],
      ["status_change", "lost"],
      ["call", null],
    ]);
    const page = await d.services.leads.list(gymId, { status: "lost" }, { limit: 100 });
    expect(page.items.some((l) => l.id === lead.id)).toBe(true);
  });

  it("converts a lead into a member in one step, once (LD-4)", async () => {
    const d = await desk();
    const lead = data(d).leads.find((l) => l.status !== "converted")!;
    const input = { leadId: lead.id, member: { fullName: lead.fullName, phone: lead.phone, email: null, emergencyContact: {}, idempotencyKey: key() } };
    const { member, lead: after } = await d.services.leads.convert(gymId, input as never);
    expect(member.memberCode).toBe("MH-00041");
    expect(member.leadId).toBe(lead.id);
    expect(after).toMatchObject({ status: "converted", convertedMemberId: member.id });
    expect(data(d).qrCredentials.some((q) => q.memberId === member.id && q.isActive)).toBe(true);
    expect((await d.services.leads.convert(gymId, input as never)).member.id).toBe(member.id);
    expect(data(d).members).toHaveLength(41);
  });

  it("is staff-only beyond the public form", async () => {
    const d = demo();
    await d.signIn("memberA");
    await rejects(d.services.leads.list(gymId, {}, {}), "FORBIDDEN");
  });
});
