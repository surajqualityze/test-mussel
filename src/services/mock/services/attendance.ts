// MOCK RUNTIME: UI emulation only. The demo scanner controls no real door or entry.
//
// AttendanceService on browser demo state (QR-ATTENDANCE). Every scan and manual check-in goes
// through the F2c state machine (`decideScan`) in the spec's order; a scan never checks anyone
// out (C-05). Auto-checkout has no background job here, so it runs lazily (idempotently) before
// each attendance read and command (C-53 D4). Live events come from store changes, which include
// other tabs' writes (FRONTEND-DATA-STRATEGY §4).

import { createDeskScanner } from "./desk-scanner";
import { pageRequestSchema } from "@/services/contracts/common";
import { attendanceCorrectionSchema, checkInSchema, checkOutSchema, correctionDateWindow, scanSchema, sessionFilterSchema, type AttendanceService, type DemoReception } from "@/services/contracts/attendance";
import type { AttendanceSession, LiveAttendanceEvent, ScanOutcome } from "@/types/domain/attendance";
import type { AttendanceSessionId, GymId, IsoInstant, MemberId, Paise, ScanEventId, ScannerDeviceId } from "@/types/primitives";
import { ServiceError } from "@/lib/errors";
import type { ScanMethod } from "@/types/enums";
import { gymDateOf } from "../clock";
import { checkOut, dayHours, decideScan } from "../rules/attendance";
import { runAutoCheckout } from "../rules/auto-checkout";
import { gymDate, isBefore, secondsBetween } from "../rules/calendar";
import { correctSession } from "../rules/corrections";
import { recomputeCredit } from "../rules/daily-credits";
import { fail } from "../rules/fail";
import { copy, type Actor, type Runtime } from "../runtime/context";
import { adjustmentsOf, membershipsOf, outstandingOf, paginate, toScanMember, validityOf } from "../runtime/mappers";
import type { DemoData, MemberRecord } from "../store/records";

/** Closes every open session past its close time (BR-10, A-06). Returns the ones it closed. */
function closeDue(d: DemoData, now: IsoInstant): AttendanceSession[] {
  const { sessions, closed } = runAutoCheckout(d.sessions, now, (date) => dayHours(date, d.hours, d.overrides));
  if (closed.length) d.sessions = sessions;
  return closed;
}

function findSession(d: DemoData, id: AttendanceSessionId): AttendanceSession {
  const s = d.sessions.find((x) => x.id === id);
  if (!s) fail("NOT_FOUND");
  return s;
}

const replaceSession = (d: DemoData, s: AttendanceSession) => {
  const i = d.sessions.findIndex((x) => x.id === s.id);
  if (i >= 0) d.sessions[i] = s;
  else d.sessions.push(s);
};

/** Live event kinds from one store state to the next. */
function liveEvents(before: ReadonlyMap<string, AttendanceSession>, after: readonly AttendanceSession[]): LiveAttendanceEvent[] {
  const events: LiveAttendanceEvent[] = [];
  for (const s of after) {
    const old = before.get(s.id);
    if (!old) {
      events.push({ type: s.checkInSource === "correction" ? "corrected" : "checked_in", session: copy(s) });
      continue;
    }
    if (JSON.stringify(old) === JSON.stringify(s)) continue;
    const type: LiveAttendanceEvent["type"] =
      old.status === "open" && s.status === "auto_closed" ? "auto_closed" : old.status === "open" && s.status === "completed" && s.checkOutSource !== "correction" ? "checked_out" : "corrected";
    events.push({ type, session: copy(s) });
  }
  return events;
}

export function createMockAttendanceService(rt: Runtime): AttendanceService & DemoReception & { desk: ReturnType<typeof createDeskScanner> } {
  async function staff(gymId: GymId, ...anyOf: Parameters<Runtime["need"]>[1][]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, ...anyOf);
    return a;
  }

  /** D4: the stand-in for the 5-minute job, before reads. Writes only when something is due. */
  function catchUp(now: IsoInstant) {
    const probe = runAutoCheckout(rt.data().sessions, now, (date) => dayHours(date, rt.data().hours, rt.data().overrides));
    if (probe.closed.length) rt.write((d) => void closeDue(d, now));
  }

  /** One scan or manual check-in, start to finish, inside a single write. */
  function admit(
    gymId: GymId,
    a: Actor,
    request: { method: ScanMethod; requestId: string; deviceId: ScannerDeviceId | null; token: string | null; memberId: MemberId | null; overrideReason: string | null },
  ): ScanOutcome {
    return rt.write((d) => {
      rt.sameGym(d, gymId);
      closeDue(d, a.now);
      const credential = request.token === null ? null : (d.qrCredentials.find((q) => q.token === request.token) ?? null);
      // The token never goes into stored requests or scan events (DATABASE-SCHEMA §4).
      const stored = { method: request.method, credentialId: credential?.id ?? (request.token === null ? null : "unknown"), memberId: request.memberId, deviceId: request.deviceId, overrideReason: request.overrideReason };
      return rt.idempotent(d, { key: request.requestId, command: "attendance.admit", request: stored, now: a.now }, () => {
        const member: MemberRecord | null =
          request.method === "qr" ? (credential ? (d.members.find((m) => m.id === credential.memberId) ?? null) : null) : (d.members.find((m) => m.id === request.memberId) ?? null);
        if (request.method === "manual_search" && !member) fail("NOT_FOUND");
        const memberId = member?.id ?? null;
        const own = memberId ? membershipsOf(d, memberId) : [];
        const lastEvent = memberId ? d.scanEvents.filter((e) => e.memberId === memberId && e.result !== "duplicate_ignored").sort((x, y) => Date.parse(y.scannedAt) - Date.parse(x.scannedAt))[0] : undefined;
        const openSession = memberId ? (d.sessions.find((s) => s.memberId === memberId && s.status === "open") ?? null) : null;

        const decision = decideScan({
          now: a.now,
          method: request.method,
          credential,
          member,
          lastNonDuplicateAt: lastEvent?.scannedAt ?? null,
          openSession,
          hours: { weekly: d.hours, overrides: d.overrides },
          settings: d.settings,
          memberships: own,
          adjustments: adjustmentsOf(d, own),
          canOverride: a.can("attendance.override"),
          overrideReason: request.overrideReason ?? undefined,
        });

        if (decision.closeStale) {
          const s = decision.closeStale.session;
          replaceSession(d, { ...s, checkOutAt: decision.closeStale.checkOutAt, checkOutSource: "system_auto", checkedOutBy: null, autoClosedAt: a.now, status: "auto_closed", durationSeconds: secondsBetween(s.checkInAt, decision.closeStale.checkOutAt) });
        }

        let session: AttendanceSession | null = decision.result === "already_inside" ? openSession : null;
        let creditCreated = false;
        if (decision.admit && member) {
          session = {
            id: rt.newId() as AttendanceSessionId,
            gymId: d.gym.id,
            memberId: member.id,
            gymDate: decision.gymDate,
            checkInAt: a.now,
            checkInSource: request.method,
            checkedInBy: a.user.id,
            admittedByOverride: decision.admittedByOverride,
            overrideReason: decision.admittedByOverride ? request.overrideReason : null,
            checkOutAt: null,
            checkOutSource: null,
            checkedOutBy: null,
            autoClosedAt: null,
            status: "open",
            durationSeconds: null,
            voidReason: null,
          };
          d.sessions.push(session);
          // BR-3/BR-4: one credit per member per gym day, from the first session.
          const credit = recomputeCredit(d.dailyCredits, d.sessions, member.id, decision.gymDate);
          d.dailyCredits = credit.credits;
          creditCreated = credit.created;
        }

        const id = (d.scanEvents.reduce((max, e) => Math.max(max, e.id), 0) + 1) as ScanEventId;
        d.scanEvents.push({
          id,
          gymId: d.gym.id,
          scannedAt: a.now,
          actorUserId: a.user.id,
          deviceId: request.deviceId,
          method: request.method,
          credentialId: credential?.id ?? null,
          memberId,
          result: decision.result,
          sessionId: session?.id ?? null,
          overrideReason: decision.admittedByOverride ? request.overrideReason : null,
        });

        const validity = decision.validity ?? (member && ["already_inside", "duplicate_ignored"].includes(decision.result) ? validityOf(d, member.id, decision.gymDate) : null);
        const outstanding = member ? outstandingOf(d, member.id) : 0;
        const outcome: ScanOutcome = {
          result: decision.result,
          member: member ? toScanMember(member) : null,
          membership:
            validity && validity.status !== "none"
              ? { planName: validity.planName, status: validity.status, effectiveEndDate: validity.effectiveEndDate, daysLeft: validity.daysLeft, graceUntil: validity.graceUntil, frozenUntil: validity.frozenUntil, startsOn: validity.startsOn }
              : null,
          // C-08: only for callers who may see payments; never blocks entry (BR-13).
          paymentWarning: a.can("payments.view_member") && outstanding > 0 ? { outstanding: outstanding as Paise } : null,
          session: session ? { id: session.id, checkInAt: session.checkInAt, durationSeconds: session.durationSeconds } : null,
          creditCreated,
          canOverride: decision.canOverride,
          scanEventId: id,
        };
        return outcome;
      });
    });
  }

  // A demo pass is an opaque, single-use reference in this tab. No credential reaches the UI.
  const passes = new Map<string, { owner: MemberId; session: AttendanceSessionId | null; expires: number; revision:number; credential: string }>();
  return {
    desk: createDeskScanner(rt, (gymId, a, token, requestId) =>
      admit(gymId, a, { method: "qr", requestId, deviceId: null, token, memberId: null, overrideReason: null }),
      catchUp, async (gym, session) => {
        const a = await staff(gym, "attendance.scan");
        rt.write(d => {
          rt.sameGym(d, gym);
          closeDue(d, a.now);
          replaceSession(d, checkOut(findSession(d, session as AttendanceSessionId), a.now, "scanner_staff", a.user.id));
        });
      }),
    async demoPhone(gymId) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!a.session.memberId || a.member?.status !== "active") fail("FORBIDDEN");
      return copy(a.user.demoPhone ?? {pending:false, revision:0});
    },

    async simulatePhoneChange(gymId,action) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!a.session.memberId || a.member?.status !== "active" || a.user.onboarding === "password") fail("FORBIDDEN");
      rt.write(d => {
        rt.sameGym(d,gymId);
        const owner = d.users.find(u => u.id === a.user.id && u.memberId === a.session.memberId);
        if (!owner || !["new","verify"].includes(action) || !!owner.demoPhone?.pending !== (action === "verify")) fail("VALIDATION");
        owner.demoPhone = { pending:action === "new", revision:(owner.demoPhone?.revision ?? 0)+1 };
      });
      passes.clear();
    },

    async issueDemoPass(gymId, session) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (a.user.demoPhone?.pending || !a.member || a.member.id !== a.session.memberId || a.user.onboarding === "password") fail("FORBIDDEN");
      catchUp(a.now);
      const d = rt.data();
      const credential = d.qrCredentials.find(q => q.memberId === a.session.memberId && q.isActive);
      if (!credential) fail("FORBIDDEN");
      const open = d.sessions.find(s => s.memberId === a.session.memberId && s.status === "open");
      if ((open?.id ?? null) !== session) fail("SESSION_NOT_OPEN");
      const id = rt.newId();
      const issued = Date.now();
      passes.clear();
      passes.set(id, {owner:a.member.id,session,revision:a.user.demoPhone?.revision ?? 0,expires:issued+30000,credential:credential.id});
      return { id, issued };
    },

    async simulateReception(gymId, id) {
      await rt.enter();
      const a = rt.actor(gymId);
      const pass = passes.get(id);
      passes.delete(id);
      if (!pass || a.user.demoPhone?.pending || pass.revision !== (a.user.demoPhone?.revision ?? 0) || pass.expires <= Date.now() || pass.owner !== a.session.memberId || a.user.onboarding === "password") fail("FORBIDDEN");
      const credential = rt.data().qrCredentials.find(q => q.memberId === pass.owner && q.id === pass.credential && q.isActive);
      if (!credential) fail("FORBIDDEN");
      if (!pass.session) {
        const outcome = admit(gymId,a,{method:"qr",requestId:id,deviceId:null,token:credential.token,memberId:null,overrideReason:null});
        if (outcome.result === "duplicate_ignored") return outcome.result;
        return outcome.result === "checked_in" ? "entered" : outcome.result === "already_inside" ? "inside" : "denied";
      }
      const sessionId = pass.session;
      return rt.write(d => {
        rt.sameGym(d,gymId);
        closeDue(d,a.now);
        const session = findSession(d,sessionId);
        if (session.memberId !== pass.owner) fail("FORBIDDEN");
        replaceSession(d,checkOut(session,a.now,"scanner_staff",a.user.id));
        d.scanEvents.push({ id:(d.scanEvents.reduce((max,e) => Math.max(max,e.id),0)+1) as ScanEventId, gymId, scannedAt:a.now,
          actorUserId:a.user.id,deviceId:null,method:"qr",credentialId:credential.id,memberId:pass.owner,result:"checked_out",sessionId,overrideReason:null });
        return "left" as const;
      });
    },

    async scan(gymId, input) {
      const a = await staff(gymId, "attendance.scan");
      const s = rt.parse(scanSchema, input);
      return admit(gymId, a, { method: "qr", requestId: s.requestId, deviceId: s.deviceId, token: s.token, memberId: null, overrideReason: null });
    },

    async checkIn(gymId, input) {
      const a = await staff(gymId, "attendance.scan");
      const c = rt.parse(checkInSchema, input);
      return admit(gymId, a, { method: "manual_search", requestId: c.requestId, deviceId: c.deviceId, token: null, memberId: c.memberId, overrideReason: c.overrideReason });
    },

    async checkOut(gymId, input) {
      const a = await staff(gymId, "attendance.scan");
      const c = rt.parse(checkOutSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        // A session the job would already have closed is not open any more (SESSION_NOT_OPEN).
        closeDue(d, a.now);
        const closed = checkOut(findSession(d, c.sessionId), a.now, c.source, a.user.id);
        replaceSession(d, closed);
        return copy(closed);
      });
    },

    async correct(gymId, input) {
      const a = await staff(gymId, "attendance.correct_today", "attendance.correct_past");
      const { reason, change } = rt.parse(attendanceCorrectionSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        closeDue(d, a.now);
        let before: AttendanceSession | null = null;
        let after: AttendanceSession;
        if (change.kind === "add_session") {
          const member = d.members.find((m) => m.id === change.memberId);
          if (!member) fail("NOT_FOUND");
          if (gymDate(change.checkInAt) !== change.gymDate) fail("VALIDATION", { gymDate: change.gymDate }, { "change.checkInAt": "Check-in must be on the chosen gym day." });
          after = {
            id: rt.newId() as AttendanceSessionId,
            gymId: d.gym.id,
            memberId: member.id,
            gymDate: change.gymDate,
            checkInAt: change.checkInAt,
            checkInSource: "correction",
            checkedInBy: a.user.id,
            admittedByOverride: false,
            overrideReason: null,
            checkOutAt: change.checkOutAt,
            checkOutSource: change.checkOutAt ? "correction" : null,
            checkedOutBy: change.checkOutAt ? a.user.id : null,
            autoClosedAt: null,
            status: change.checkOutAt ? "completed" : "open",
            durationSeconds: null,
            voidReason: null,
          };
        } else {
          before = findSession(d, change.sessionId);
          if (before.status === "voided") fail("VALIDATION", { status: "voided" }, { _form: "This visit was voided." });
          if (change.kind === "void") after = before;
          else if (change.kind === "close") {
            if (before.status !== "open") fail("SESSION_NOT_OPEN");
            after = { ...before, checkOutAt: change.checkOutAt, checkedOutBy: a.user.id };
          } else {
            // A closed visit can't be reopened by clearing its check-out time.
            if (change.checkOutAt === null && before.status !== "open") fail("VALIDATION", undefined, { "change.checkOutAt": "Enter the check-out time." });
            after = { ...before, checkInAt: change.checkInAt, checkOutAt: change.checkOutAt, checkedOutBy: change.checkOutAt && change.checkOutAt !== before.checkOutAt ? a.user.id : before.checkedOutBy };
          }
        }
        // QR-ATTENDANCE §8: within the last 90 days and not in the future.
        for (const day of [before?.gymDate, gymDate(after.checkInAt)]) {
          if (day && !correctionDateWindow(day, a.today)) fail("VALIDATION", { gymDate: day }, { _form: "Corrections are possible for the last 90 days only." });
        }
        if (after.checkOutAt && isBefore(a.now, after.checkOutAt)) fail("VALIDATION", undefined, { "change.checkOutAt": "Check-out can't be in the future." });
        const result = correctSession({
          kind: change.kind,
          before,
          after,
          all: d.sessions,
          reason,
          now: a.now,
          today: a.today,
          actor: a.user.id,
          can: { correctPastDays: a.can("attendance.correct_past") },
          newId: rt.newId,
        });
        replaceSession(d, result.session);
        d.attendanceAdjustments.push(result.adjustment);
        // BR-14: credits follow the earliest remaining session of each affected day.
        for (const day of new Set([before?.gymDate, result.session.gymDate].filter((x): x is NonNullable<typeof x> => !!x))) {
          d.dailyCredits = recomputeCredit(d.dailyCredits, d.sessions, result.session.memberId, day).credits;
        }
        return copy(result.session);
      });
    },

    async listSessions(gymId, filter, page) {
      await rt.enter();
      const a = rt.actor(gymId);
      const f = rt.parse(sessionFilterSchema, filter);
      const p = rt.parse(pageRequestSchema, page);
      // Staff see everyone; a member may list only their own visits (S).
      if (!a.can("attendance.view") && !(a.session.memberId && f.memberId === a.session.memberId)) fail("FORBIDDEN");
      catchUp(a.now);
      const d = rt.data();
      const members = new Map(d.members.map((m) => [m.id as string, m]));
      const rows = d.sessions
        .filter(
          (s) =>
            s.gymDate >= f.from &&
            s.gymDate <= f.to &&
            (!f.memberId || s.memberId === f.memberId) &&
            (!f.status || s.status === f.status) &&
            (!f.source || s.checkInSource === f.source) &&
            (!f.overrideOnly || s.admittedByOverride),
        )
        .sort((x, y) => Date.parse(y.checkInAt) - Date.parse(x.checkInAt))
        .map((s) => ({ session: s, member: toScanMember(members.get(s.memberId)!) }));
      return copy(paginate(rows, p));
    },

    async currentlyInside(gymId) {
      const a = await staff(gymId, "attendance.view");
      catchUp(a.now);
      const d = rt.data();
      return copy(
        d.sessions
          .filter((s) => s.status === "open")
          .sort((x, y) => Date.parse(y.checkInAt) - Date.parse(x.checkInAt))
          .map((s) => ({ session: s, member: toScanMember(d.members.find((m) => m.id === s.memberId)!) })),
      );
    },

    async recentScans(gymId, limit) {
      const a = await staff(gymId, "attendance.view");
      catchUp(a.now);
      const d = rt.data();
      const person = (id: string | null) => {
        const m = id && d.members.find((x) => x.id === id);
        return m ? toScanMember(m) : null;
      };
      const scans = d.scanEvents
        .filter((e) => gymDateOf(e.scannedAt) === a.today)
        .map((e) => ({ at: e.scannedAt, result: e.result, member: person(e.memberId), overridden: e.overrideReason !== null }));
      // A staff check-out writes no scan event, only the phone pass does.
      const scannedOut = new Set(d.scanEvents.filter((e) => e.result === "checked_out").map((e) => e.sessionId));
      const outs = d.sessions
        .filter((s) => s.gymDate === a.today && s.status === "completed" && s.checkOutAt && !scannedOut.has(s.id))
        .map((s) => ({ at: s.checkOutAt!, result: "checked_out" as const, member: person(s.memberId), overridden: false }));
      return copy([...scans, ...outs].sort((x, y) => Date.parse(y.at) - Date.parse(x.at)).slice(0, limit));
    },

    subscribeLive(gymId, onEvent) {
      // Synchronous by contract, so the checks run without latency or simulated failures.
      const a = rt.actor(gymId);
      if (!a.can("attendance.view")) throw new ServiceError("FORBIDDEN", "mock", { details: { permission: "attendance.view" } });
      let seen = new Map(rt.data().sessions.map((s) => [s.id as string, s]));
      return rt.store.subscribe(() => {
        const now = rt.data().sessions;
        const events = liveEvents(seen, now);
        seen = new Map(now.map((s) => [s.id as string, s]));
        for (const e of events) onEvent(e);
      });
    },
  };
}

