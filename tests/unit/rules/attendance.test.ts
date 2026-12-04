import { describe, expect, it } from "vitest";
import { demoOpeningHours } from "@/services/fixtures/gym";
import { checkInWindow, checkOut, dayHours, decideScan, isDuplicate, type ScanInput } from "@/services/mock/rules/attendance";
import { autoCheckoutAt, runAutoCheckout } from "@/services/mock/rules/auto-checkout";
import { localParts, zonedInstant } from "@/services/mock/rules/calendar";
import { checkCorrectionDay, correctSession } from "@/services/mock/rules/corrections";
import { creditFor, recomputeCredit } from "@/services/mock/rules/daily-credits";
import { freezeMembership } from "@/services/mock/rules/adjustments";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { HoursOverride } from "@/types/domain/gym";
import type { MemberRecord, QrCredentialRecord } from "@/services/mock/store/records";
import type { AttendanceSessionId, GymId, IsoInstant, LocalTime, MemberId } from "@/types/primitives";
import { autoCheckoutExamples, duplicateExamples, graceScanExamples, windowExamples } from "../../fixtures/rule-examples/attendance";
import { ctx, d, expectMock, MEMBER, membership, OWNER } from "./helpers";

const at = (date: string, time: string) => zonedInstant(d(date), time);
const member = { id: MEMBER, status: "active" } as MemberRecord;
const credential = { id: "q1", memberId: MEMBER, isActive: true } as unknown as QrCredentialRecord;
const settings = { graceDays: 0, checkinEarlyMinutes: 15, duplicateScanSeconds: 60 };
const current = membership("2026-11-15"); // 15 Nov – 14 Dec 2026

function scan(over: Partial<ScanInput> = {}): ScanInput {
  return {
    now: at("2026-12-04", "07:42"),
    method: "qr",
    credential,
    member,
    lastNonDuplicateAt: null,
    openSession: null,
    hours: { weekly: demoOpeningHours, overrides: [] },
    settings,
    memberships: [current],
    adjustments: [],
    canOverride: true,
    ...over,
  };
}

let sid = 0;
function session(date: string, inAt: string, over: Partial<AttendanceSession> = {}): AttendanceSession {
  return {
    id: `s-${++sid}` as AttendanceSessionId,
    gymId: "g" as GymId,
    memberId: MEMBER,
    gymDate: d(date),
    checkInAt: at(date, inAt),
    checkInSource: "qr",
    checkedInBy: OWNER,
    admittedByOverride: false,
    overrideReason: null,
    checkOutAt: null,
    checkOutSource: null,
    checkedOutBy: null,
    autoClosedAt: null,
    status: "open",
    durationSeconds: null,
    voidReason: null,
    ...over,
  };
}

describe("BR-7 check-in window (A-05, A-07)", () => {
  it.each(windowExamples)("$date $time → $result ($source)", ({ date, time, result }) => {
    const { seconds } = localParts(at(date, time));
    expect(checkInWindow(dayHours(d(date), demoOpeningHours, []), seconds, 15)).toBe(result);
  });
  it("holiday overrides take precedence over weekday hours", () => {
    const overrides: HoursOverride[] = [
      { date: d("2026-12-04"), isClosed: true, note: "Holiday" },
      { date: d("2026-12-06"), isClosed: false, opensAt: "08:00" as LocalTime, closesAt: "12:00" as LocalTime, note: "Special Sunday" },
    ];
    expect(dayHours(d("2026-12-04"), demoOpeningHours, overrides)).toMatchObject({ isClosed: true, source: "override" });
    expect(checkInWindow(dayHours(d("2026-12-06"), demoOpeningHours, overrides), 9 * 3600, 15)).toBe("open");
  });
});

describe("BR-5 duplicate window (C-05, C-52)", () => {
  const first = at("2026-12-04", "07:42");
  it.each(duplicateExamples)("$after s later → duplicate $duplicate ($source)", ({ after, duplicate }) => {
    const now = new Date(Date.parse(first) + after * 1000).toISOString() as IsoInstant;
    expect(isDuplicate(first, now, 60)).toBe(duplicate);
  });
  it("AC-ATT-02: a repeat scan within 60 s is ignored and changes nothing", () => {
    const open = session("2026-12-04", "07:42");
    const r = decideScan(scan({ now: at("2026-12-04", "07:42:30"), lastNonDuplicateAt: at("2026-12-04", "07:42"), openSession: open }));
    expect(r).toMatchObject({ result: "duplicate_ignored", admit: false, closeStale: null, countsForDuplicateWindow: false });
  });
  it("AC-ATT-03 / §10: 61 s later shows already_inside, never a check-out", () => {
    const open = session("2026-12-04", "07:42");
    const r = decideScan(scan({ now: at("2026-12-04", "07:43:01"), lastNonDuplicateAt: at("2026-12-04", "07:42"), openSession: open }));
    expect(r).toMatchObject({ result: "already_inside", admit: false });
  });
});

describe("scan order (QR-ATTENDANCE §3.1)", () => {
  it("checks credential → member → duplicate → open session → hours → validity, in that order", () => {
    const revoked = { ...credential, isActive: false } as QrCredentialRecord;
    const inactive = { ...member, status: "inactive" } as MemberRecord;
    const recent = at("2026-12-06", "09:59:30");
    // Every later gate would also fail; each result shows the earliest one wins.
    const everything = { now: at("2026-12-06", "10:00"), lastNonDuplicateAt: recent, openSession: session("2026-12-06", "09:00"), memberships: [] };
    expect(decideScan(scan({ ...everything, credential: null, member: inactive })).result).toBe("invalid_qr");
    expect(decideScan(scan({ ...everything, credential: revoked, member: inactive })).result).toBe("qr_revoked");
    expect(decideScan(scan({ ...everything, member: inactive })).result).toBe("member_inactive");
    expect(decideScan(scan(everything)).result).toBe("duplicate_ignored");
    expect(decideScan(scan({ ...everything, lastNonDuplicateAt: null })).result).toBe("already_inside");
    expect(decideScan(scan({ ...everything, lastNonDuplicateAt: null, openSession: null })).result).toBe("gym_closed");
    expect(decideScan(scan({ now: at("2026-12-04", "05:00"), memberships: [] })).result).toBe("outside_hours");
    expect(decideScan(scan({ memberships: [] })).result).toBe("no_membership");
    expect(decideScan(scan()).result).toBe("checked_in");
  });
  it("AC-ATT-01: a valid member is admitted", () => {
    expect(decideScan(scan())).toMatchObject({ result: "checked_in", admit: true, admittedByOverride: false, gymDate: "2026-12-04" });
  });
  it("AC-ATT-18: manual search follows the same rules without a QR", () => {
    expect(decideScan(scan({ method: "manual_search", credential: null })).result).toBe("checked_in");
    expect(decideScan(scan({ method: "manual_search", credential: null, memberships: [] })).result).toBe("no_membership");
  });
  it("a stale open session from a previous day is closed at its own closing time, then the scan continues", () => {
    const stale = session("2026-12-03", "08:00");
    const r = decideScan(scan({ openSession: stale }));
    expect(r.result).toBe("checked_in");
    expect(r.closeStale).toEqual({ session: stale, checkOutAt: at("2026-12-03", "22:00") });
  });
  it("never returns checked_out: a scan never checks anyone out (C-05)", () => {
    const open = session("2026-12-04", "07:00");
    for (const s of [0, 30, 60, 61, 3600]) {
      const now = new Date(Date.parse(at("2026-12-04", "08:00")) + s * 1000).toISOString() as IsoInstant;
      expect(decideScan(scan({ now, openSession: open, lastNonDuplicateAt: at("2026-12-04", "08:00") })).result).not.toBe("checked_out");
    }
  });
});

describe("BR-8 validity at the scanner", () => {
  const ending = membership("2026-10-31"); // 31 Oct – 30 Nov 2026
  it.each(graceScanExamples)("$date with grace $graceDays → $result ($source)", ({ date, graceDays, result }) => {
    expect(decideScan(scan({ now: at(date, "10:00"), memberships: [ending], settings: { ...settings, graceDays } })).result).toBe(result);
  });
  it("AC-ATT-07: grace admissions carry the grace notice data", () => {
    const r = decideScan(scan({ now: at("2026-12-02", "10:00"), memberships: [ending], settings: { ...settings, graceDays: 3 } }));
    expect(r.validity).toMatchObject({ status: "grace", graceUntil: "2026-12-03" });
  });
  it("AC-ATT-08: a frozen member is rejected and sees the freeze end", () => {
    const c = freezeMembership(ctx(), { memberships: [current], adjustments: [] }, { membershipId: current.id, start: d("2026-12-03"), end: d("2026-12-05"), reason: "Travel", today: d("2026-12-03"), can: { backdateFreeze: false, overrideFreezeLimits: false } });
    const r = decideScan(scan({ memberships: c.memberships, adjustments: c.added }));
    expect(r).toMatchObject({ result: "membership_frozen", canOverride: true });
    expect(r.validity?.frozenUntil).toBe("2026-12-05");
  });
  it("renewed early and current expired yesterday: today is expired, not upcoming (§10)", () => {
    const next = membership("2026-12-02");
    expect(decideScan(scan({ now: at("2026-12-01", "10:00"), memberships: [ending, next] })).result).toBe("membership_expired");
    expect(decideScan(scan({ now: at("2026-11-20", "10:00"), memberships: [next] })).result).toBe("membership_upcoming");
  });
  it("BR-13: payment status is not an input; an unpaid member is admitted", () => {
    expect(decideScan(scan()).result).toBe("checked_in");
  });
});

describe("BR-9 overrides", () => {
  it("AC-ATT-06: an expired member can be admitted by override with a reason, flagged", () => {
    const r = decideScan(scan({ memberships: [], overrideReason: "Paying today" }));
    expect(r).toMatchObject({ result: "checked_in", admit: true, admittedByOverride: true });
  });
  it("is not offered for invalid or revoked QR or inactive members", () => {
    expect(decideScan(scan({ credential: null })).canOverride).toBe(false);
    expect(decideScan(scan({ member: { ...member, status: "inactive" } as MemberRecord, overrideReason: "x" })).result).toBe("member_inactive");
  });
  it("needs the permission and a reason", () => {
    expect(decideScan(scan({ memberships: [], canOverride: false })).canOverride).toBe(false);
    expect(decideScan(scan({ memberships: [], canOverride: false, overrideReason: "Paying today" })).result).toBe("forbidden");
    expectMock(() => decideScan(scan({ memberships: [], overrideReason: "  " })), "REASON_REQUIRED");
  });
  it("is the follow-up to a red card, so the duplicate window doesn't block it", () => {
    const r = decideScan(scan({ memberships: [], overrideReason: "Paying today", lastNonDuplicateAt: at("2026-12-04", "07:41:50") }));
    expect(r.result).toBe("checked_in");
  });
  it("still can't admit a member who is already inside", () => {
    expect(decideScan(scan({ overrideReason: "x y z", openSession: session("2026-12-04", "07:00") })).result).toBe("already_inside");
  });
});

describe("check-out (BR-11, AC-ATT-04)", () => {
  it("records the source and duration", () => {
    const s = checkOut(session("2026-12-04", "07:42"), at("2026-12-04", "08:54"), "scanner_staff", OWNER);
    expect(s).toMatchObject({ status: "completed", checkOutSource: "scanner_staff", durationSeconds: 72 * 60 });
  });
  it("refuses a closed session", () => {
    const s = checkOut(session("2026-12-04", "07:42"), at("2026-12-04", "08:00"), "manual_staff", OWNER);
    expectMock(() => checkOut(s, at("2026-12-04", "09:00"), "manual_staff", OWNER), "SESSION_NOT_OPEN");
  });
});

describe("daily credits (BR-3, BR-4, BR-14, C-22)", () => {
  it("AC-ATT-05: a second visit the same day keeps one credit, from the first session", () => {
    const a = { ...session("2026-12-04", "07:00"), status: "completed" as const };
    const b = session("2026-12-04", "18:00");
    const first = recomputeCredit([], [a], MEMBER, d("2026-12-04"));
    expect(first.created).toBe(true);
    const second = recomputeCredit(first.credits, [a, b], MEMBER, d("2026-12-04"));
    expect(second).toMatchObject({ created: false, removed: false });
    expect(second.credits).toEqual([expect.objectContaining({ firstSessionId: a.id })]);
  });
  it("AC-ATT-13: voiding the only session removes the credit; voiding one of two re-points it", () => {
    const a = session("2026-12-04", "07:00", { status: "completed" });
    const b = session("2026-12-04", "18:00", { status: "completed" });
    const both = recomputeCredit([], [a, b], MEMBER, d("2026-12-04")).credits;
    const voidA = recomputeCredit(both, [{ ...a, status: "voided" }, b], MEMBER, d("2026-12-04"));
    expect(voidA.credits[0].firstSessionId).toBe(b.id);
    const voidBoth = recomputeCredit(voidA.credits, [{ ...a, status: "voided" }, { ...b, status: "voided" }], MEMBER, d("2026-12-04"));
    expect(voidBoth).toMatchObject({ credits: [], removed: true });
  });
  it("credits override, correction and auto-closed sessions too", () => {
    const s = session("2026-12-04", "07:00", { admittedByOverride: true, status: "auto_closed", checkInSource: "correction" });
    expect(creditFor([s], MEMBER, d("2026-12-04"))).not.toBeNull();
  });
  it("counts a 23:50 IST check-in on that gym day, not the UTC day", () => {
    const s = session("2026-12-04", "23:50");
    expect(s.checkInAt.slice(0, 10)).toBe("2026-12-04");
    const early = session("2026-12-05", "00:10");
    expect(early.checkInAt.slice(0, 10)).toBe("2026-12-04"); // UTC date differs from the gym date
    expect(localParts(early.checkInAt).date).toBe("2026-12-05");
  });
  it("keeps other members and days untouched", () => {
    const other = { gymId: "g" as GymId, memberId: "other" as MemberId, gymDate: d("2026-12-04"), firstSessionId: "x" as AttendanceSessionId, firstCheckInAt: at("2026-12-04", "07:00") };
    expect(recomputeCredit([other], [session("2026-12-04", "08:00")], MEMBER, d("2026-12-04")).credits).toHaveLength(2);
  });
});

describe("auto-checkout (BR-10, A-06, A-07)", () => {
  it.each(autoCheckoutExamples)("$source", ({ date, checkIn, closesAt, closesLocal }) => {
    const hours = closesAt === null ? { isClosed: true as const, date: d(date), source: "weekday" as const, note: null } : { isClosed: false as const, opensAt: "06:00" as LocalTime, closesAt: closesAt as LocalTime, date: d(date), source: "weekday" as const, note: null };
    expect(autoCheckoutAt(session(date, checkIn), hours)).toBe(at(date, closesLocal));
  });
  it("23:59:59 IST is 18:29:59Z", () => {
    expect(at("2026-12-06", "23:59:59")).toBe("2026-12-06T18:29:59.000Z");
  });
  const hoursOn = (date: string) => dayHours(d(date), demoOpeningHours, []);
  it("AC-ATT-10: closes after closing time with system_auto and the job time; re-running changes nothing", () => {
    const open = session("2026-12-04", "07:42");
    const before = runAutoCheckout([open], at("2026-12-04", "21:59:59"), hoursOn);
    expect(before.closed).toHaveLength(0);
    const job = at("2026-12-04", "22:05");
    const run = runAutoCheckout([open], job, hoursOn);
    expect(run.closed[0]).toMatchObject({ status: "auto_closed", checkOutAt: at("2026-12-04", "22:00"), checkOutSource: "system_auto", autoClosedAt: job, checkedOutBy: null });
    const again = runAutoCheckout(run.sessions, at("2026-12-04", "22:10"), hoursOn);
    expect(again.closed).toHaveLength(0);
    expect(again.sessions).toEqual(run.sessions);
  });
  it("AC-ATT-11: after 2 missed days, each stale session closes at its own day's closing time", () => {
    const fri = session("2026-12-04", "07:00");
    const sat = session("2026-12-05", "08:00", { memberId: "m2" as MemberId });
    const sun = session("2026-12-06", "10:00", { memberId: "m3" as MemberId, admittedByOverride: true });
    const run = runAutoCheckout([fri, sat, sun], at("2026-12-07", "09:00"), hoursOn);
    expect(run.closed.map((s) => s.checkOutAt)).toEqual([at("2026-12-04", "22:00"), at("2026-12-05", "22:00"), at("2026-12-06", "23:59:59")]);
  });
  it("leaves completed and voided sessions alone", () => {
    const done = session("2026-12-04", "07:00", { status: "completed" });
    expect(runAutoCheckout([done], at("2026-12-05", "09:00"), hoursOn).closed).toHaveLength(0);
  });
});

describe("corrections (A-11, BR-15, AC-ATT-12)", () => {
  const today = d("2026-12-04");
  const now = at("2026-12-04", "12:00");
  let n = 0;
  const base = { now, today, actor: OWNER, newId: () => `aa-${++n}`, reason: "Forgot to scan out" };
  it("receptionist can correct today only; owner any earlier day", () => {
    expect(() => checkCorrectionDay(today, today, { correctPastDays: false })).not.toThrow();
    expectMock(() => checkCorrectionDay(d("2026-12-03"), today, { correctPastDays: false }), "FORBIDDEN");
    expect(() => checkCorrectionDay(d("2026-12-03"), today, { correctPastDays: true })).not.toThrow();
  });
  it("closing a session records the correction source and before/after", () => {
    const open = session("2026-12-04", "07:00");
    const r = correctSession({ ...base, kind: "close", before: open, after: { ...open, checkOutAt: at("2026-12-04", "08:30") }, all: [open], can: { correctPastDays: false } });
    expect(r.session).toMatchObject({ status: "completed", checkOutSource: "correction", durationSeconds: 90 * 60 });
    expect(r.adjustment).toMatchObject({ kind: "close", reason: "Forgot to scan out", before: expect.objectContaining({ status: "open" }), after: expect.objectContaining({ status: "completed" }) });
  });
  it("refuses overlaps, future times and a check-out before check-in", () => {
    const morning = session("2026-12-04", "07:00", { status: "completed", checkOutAt: at("2026-12-04", "08:00") });
    const add = (inAt: string, out: string) => {
      const s = session("2026-12-04", inAt, { checkOutAt: at("2026-12-04", out) });
      return () => correctSession({ ...base, kind: "add_session", before: null, after: s, all: [morning], can: { correctPastDays: false } });
    };
    expectMock(add("07:30", "09:00"), "VALIDATION");
    expectMock(add("11:00", "13:00"), "VALIDATION");
    expectMock(add("10:00", "09:00"), "VALIDATION");
    expect(add("08:00", "09:00")().session).toMatchObject({ checkInSource: "correction", status: "completed" });
  });
  it("needs a reason; voiding marks the session voided", () => {
    const s = session("2026-12-04", "07:00", { status: "completed", checkOutAt: at("2026-12-04", "08:00") });
    expectMock(() => correctSession({ ...base, reason: "", kind: "void", before: s, after: s, all: [s], can: { correctPastDays: false } }), "REASON_REQUIRED");
    expect(correctSession({ ...base, kind: "void", before: s, after: s, all: [s], can: { correctPastDays: false } }).session).toMatchObject({ status: "voided", voidReason: "Forgot to scan out" });
  });
});
