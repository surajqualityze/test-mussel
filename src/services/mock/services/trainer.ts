// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The Trainer Portal's demo service. Every call first asks trainer-access whether the owner has
// approved this trainer and what is theirs; the rest of a trainer's record is stored with their user.
// Owner and member answers (approvals, accepting a recommendation) are never invented: what the trainer
// sends stays "waiting".

import { bookingChecks, dayOf, hasLapsed, HOUR, isLate, MINUTE, NO_SHOW_MINUTES, rangeProblem, recommendationEnds } from "@/lib/trainer/rules";
import { trainerAction, type TrainerAction, type TrainerRecord, type TrainerService, type TrainerView } from "@/services/contracts/trainer";
import type { Coaching } from "@/services/contracts/coaching";
import { trainerStates } from "@/services/fixtures/people";
import { DEMO_CLIENT_NAMES, exerciseCatalogue } from "@/services/fixtures/trainer";
import type { GymId, IsoInstant } from "@/types/primitives";
import type { z } from "zod";
import { fail } from "../rules/fail";
import { closedRecord, coachOf, needAction, offersFor, recordFor, scoped } from "./trainer-access";
import { snapshot } from "./coaching";
import { copy, type Actor, type Runtime } from "../runtime/context";
import type { DemoData, UserRecord } from "../store/records";

export function createTrainer(rt: Runtime): TrainerService {
  function trainer(gym: GymId): Actor {
    const a = rt.actor(gym);
    if (!a.roles.includes("trainer")) fail("FORBIDDEN");
    return a;
  }

  /** Requests lapse 2 hours before they start (SA-11). True when something changed. */
  function lapse(r: TrainerRecord, now: IsoInstant): boolean {
    const stale = r.bookings.filter((b) => hasLapsed(b, now));
    for (const b of stale) Object.assign(b, { status: "expired", decided: now });
    return stale.length > 0;
  }

  /** Until the owner approves, and again once they suspend or close the account, only the profile leaves the service. */
  function view(d: DemoData, coaching: Coaching, saved: TrainerRecord | undefined, a: Actor): TrainerView {
    const coach = coachOf(coaching, a.user.id);
    const active = coach.status === "active";
    const own = recordFor(saved, a.user.id, a.now);
    const r = active ? scoped(d, coaching, a.user.id, own, a.now) : closedRecord(own, a.now);
    return copy({
      ...r, status: coach.status, setup: coach.status !== "setup_incomplete" ? null : coach.usernameConfirmed ? "profile" : "username",
      profile: { ...r.profile, username: coach.username }, shiftHours: { from: coach.shiftStart, to: coach.shiftEnd },
      name: a.user.fullName, email: a.user.email, gym: d.gym.name, now: a.now, offers: active ? offersFor(coaching, a.user.id) : [], exercises: active ? exerciseCatalogue : [],
    });
  }

  /** Unique across trainers, invited ones too, the demo account states and the demo clients. */
  const available = (coaching: Coaching, username: string, me: UserRecord) =>
    !coaching.coaches.some((c) => c.id !== me.id && c.username === username) && !Object.values(trainerStates).some((x) => x.username === username) && !DEMO_CLIENT_NAMES.includes(username);

  /** `r` is what gets saved; `s` is the part of it this trainer may touch, so an id outside it is NOT_FOUND. */
  function apply(d: DemoData, coaching: Coaching, me: UserRecord, r: TrainerRecord, input: z.output<typeof trainerAction>, now: IsoInstant) {
    const coach = coachOf(coaching, me.id);
    const s = scoped(d, coaching, me.id, r, now);
    const today = dayOf(now);
    const find = <T extends { id: string }>(rows: T[], id: string): T => rows.find((x) => x.id === id) ?? fail("NOT_FOUND");
    const booking = (id: string, ...allowed: string[]) => {
      const b = find(s.bookings, id);
      if (!allowed.includes(b.status)) fail("VALIDATION", { status: b.status });
      return b;
    };
    const settle = (b: TrainerRecord["bookings"][number], status: typeof b.status, reason: string | null = null) => Object.assign(b, { status, decided: now, reason });

    switch (input.type) {
      case "username":
        // C-69: chosen once, during set-up. Later changes go through the owner.
        if (coach.usernameConfirmed) fail("FORBIDDEN");
        if (!available(coaching, input.username, me)) fail("VALIDATION", undefined, { username: `${input.username} is taken.` });
        Object.assign(coach, { username: input.username, usernameConfirmed: true });
        return;
      case "profile":
        if (coach.status === "setup_incomplete" && !coach.usernameConfirmed) fail("FORBIDDEN");
        Object.assign(r.profile, input.value);
        if (coach.status === "setup_incomplete") {
          coach.status = "pending_approval"; // the owner decides from here (INV-2)
          coaching.events.push({ actor: me.id, at: now, action: "Trainer submitted for approval", record: me.fullName, reason: "" });
        }
        return;
      case "certify":
        r.profile.certifications.push({ ...input.value, id: rt.newId(), verified: false });
        return;
      case "scan": {
        const open = coaching.shifts?.find((x) => x.coach === me.id && !x.end);
        if (open) Object.assign(open, { end: now, closedBy: me.id });
        else (coaching.shifts ??= []).push({ id: rt.newId(), coach: me.id, start: now, end: null, auto: false, openedBy: me.id, closedBy: null });
        return;
      }
      case "correct":
        if (input.date > today) fail("VALIDATION", undefined, { date: "Choose today or an earlier day." });
        r.corrections.unshift({ id: rt.newId(), date: input.date, kind: input.kind, time: input.time, note: input.note, sent: now });
        return;
      case "hours": {
        const problem = rangeProblem(input.ranges);
        if (problem) fail("VALIDATION", { problem }, { ranges: "Check these hours." });
        r.week[input.day] = [...input.ranges].sort((a, b) => a.from.localeCompare(b.from));
        r.hoursSet = r.week.some((x) => x.length > 0);
        return;
      }
      case "leave":
        if (input.from < today) fail("VALIDATION", undefined, { from: "Choose today or a later day." });
        if (input.to < input.from) fail("VALIDATION", undefined, { to: "The last day can’t be before the first." });
        if (r.timeOff.some((t) => t.status !== "withdrawn" && t.from <= input.to && input.from <= t.to)) fail("VALIDATION", undefined, { from: "You already have time off on these days." });
        r.timeOff.unshift({ id: rt.newId(), from: input.from, to: input.to, reason: input.reason, status: "waiting" });
        return;
      case "withdraw-leave": {
        const t = find(r.timeOff, input.id);
        if (t.status !== "waiting") fail("VALIDATION");
        t.status = "withdrawn";
        return;
      }
      case "confirm": {
        const b = booking(input.id, "pending");
        const failed = bookingChecks(b, s, now).filter((c) => !c.ok);
        if (failed.length) fail("VALIDATION", { checks: failed.map((c) => c.key) });
        settle(b, "confirmed");
        b.suggested = [];
        return;
      }
      case "decline": {
        const b = booking(input.id, "pending");
        settle(b, "declined", input.reason);
        b.message = input.message || null;
        return;
      }
      case "suggest": {
        const b = booking(input.id, "pending", "confirmed");
        if (new Set(input.times).size !== input.times.length) fail("VALIDATION");
        for (const start of input.times) {
          const checks = bookingChecks({ ...b, start }, s, now).filter((c) => !c.ok && c.key !== "sessions");
          if (checks.length || isLate(start, now)) fail("VALIDATION", undefined, { times: "One of these times is no longer free. Choose another." });
        }
        b.suggested = input.times;
        b.message = input.message || null;
        return;
      }
      case "cancel": {
        const b = booking(input.id, "confirmed");
        if (Date.parse(b.start) <= Date.parse(now)) fail("VALIDATION");
        settle(b, "cancelled_by_trainer", input.reason); // C-71: never uses the member's session
        return;
      }
      case "complete": {
        const b = booking(input.id, "confirmed");
        if (Date.parse(b.start) > Date.parse(now)) fail("VALIDATION");
        settle(b, "completed");
        if (r.live?.bookingId === b.id) r.live = null;
        return;
      }
      case "no-show": {
        const b = booking(input.id, "confirmed");
        if (b.checkedIn || Date.parse(now) - Date.parse(b.start) < NO_SHOW_MINUTES * MINUTE) fail("VALIDATION");
        settle(b, "no_show");
        return;
      }
      case "review":
        booking(input.id, "completed", "no_show", "cancelled_late").review = true;
        return;
      case "note":
        find(s.clients, input.clientId);
        r.notes.unshift({ id: rt.newId(), clientId: input.clientId, text: input.text, visibility: input.visibility, at: now });
        return;
      case "remind":
        find(s.packs, input.packId).reminded = now;
        (r.reminded ??= {})[input.packId] = now;
        return;
      case "ask-share":
        find(s.clients, input.clientId).askedToShare = true;
        r.asked = [...new Set([...(r.asked ?? []), input.clientId])];
        return;
      case "template": {
        const existing = input.id ? find(r.templates, input.id) : null;
        if (existing && !existing.mine) fail("FORBIDDEN"); // gym templates are read-only: duplicate first
        if (existing) Object.assign(existing, input.value, { edited: now });
        else r.templates.unshift({ id: rt.newId(), mine: true, edited: now, ...input.value });
        return;
      }
      case "duplicate": {
        const t = find(r.templates, input.id);
        r.templates.unshift({ ...copy(t), id: rt.newId(), name: `${t.name} (copy)`.slice(0, 80), mine: true, edited: now });
        return;
      }
      case "recommend": {
        find(s.clients, input.clientId);
        const t = find(r.templates, input.templateId);
        if (r.recommendations.some((x) => x.clientId === input.clientId && x.templateId === t.id && x.status === "waiting" && recommendationEnds(x.sent) >= today)) fail("VALIDATION", undefined, { templateId: "This workout is already waiting for them." });
        r.recommendations.unshift({ id: rt.newId(), clientId: input.clientId, templateId: t.id, name: t.name, mode: input.mode, day: input.day, message: input.message, sent: now, status: "waiting", decided: null });
        return;
      }
      case "recommendation-message":
      case "withdraw-recommendation": {
        const x = find(s.recommendations, input.id);
        if (x.status !== "waiting") fail("VALIDATION");
        if (input.type === "recommendation-message") x.message = input.message;
        else Object.assign(x, { status: "withdrawn", decided: now });
        return;
      }
      case "log": {
        const l = find(s.logs, input.id);
        if (!find(s.clients, l.clientId).sharesLogs) fail("FORBIDDEN"); // TR-3
        Object.assign(l, { comment: input.comment, note: input.note, reviewed: true });
        return;
      }
      case "start": {
        const b = booking(input.id, "confirmed");
        // A session opens on its own day, from an hour before.
        if (Date.parse(b.start) - Date.parse(now) > HOUR) fail("VALIDATION", { early: true });
        if (r.live && r.live.bookingId !== b.id) fail("VALIDATION", { live: r.live.bookingId });
        const t = find(r.templates, input.templateId);
        r.live ??= { bookingId: b.id, templateId: t.id, started: now, sets: t.exercises.map(() => []) };
        return;
      }
      case "set": {
        const sets = s.live?.sets[input.exercise] ?? fail("NOT_FOUND");
        sets.push({ weight: input.weight, reps: input.reps });
        return;
      }
      case "finish": {
        if (!s.live) fail("NOT_FOUND");
        const b = find(s.bookings, s.live.bookingId);
        const t = find(r.templates, s.live.templateId);
        const { sets, started } = s.live;
        r.live = null;
        if (b.status === "confirmed") settle(b, "completed");
        const entries = t.exercises.flatMap((e, i) => (sets[i]?.length ? [{ name: e.name, sets: sets[i].map((s) => (s.weight ? `${s.weight} kg × ${s.reps}` : `${s.reps}${e.unit === "s" ? " s" : ""}`)).join(" · "), highlight: null }] : []));
        const pack = find(s.packs, b.packId);
        for (const clientId of entries.length ? pack.clientIds : [])
          r.logs.unshift({ id: rt.newId(), clientId, title: t.name, at: now, minutes: Math.max(1, Math.round((Date.parse(now) - Date.parse(started)) / MINUTE)), session: null, entries, comment: "", note: "", reviewed: true });
        return;
      }
      case "read":
        for (const n of input.id ? [find(r.notifications, input.id)] : r.notifications) n.read = true;
        return;
      case "settings":
        r.settings = input.value;
        return;
    }
  }

  return {
    async read(gym) {
      await rt.enter();
      const a = trainer(gym);
      const d = rt.data();
      const coaching = snapshot(d);
      const saved = a.user.trainer;
      if (coachOf(coaching, a.user.id).status !== "active" || (saved && !lapse(copy(saved), a.now))) return view(d, coaching, saved, a);
      return rt.write((draft) => {
        const me = draft.users.find((u) => u.id === a.user.id)!;
        lapse((me.trainer ??= recordFor(undefined, me.id, a.now)), a.now);
        return view(draft, snapshot(draft), me.trainer, a);
      });
    },
    async usernameFree(gym, username) {
      await rt.enter();
      const a = trainer(gym);
      const coaching = snapshot(rt.data());
      needAction(coachOf(coaching, a.user.id), "username");
      return available(coaching, username.toLowerCase(), a.user);
    },
    async update(gym, action: TrainerAction) {
      await rt.enter();
      const a = trainer(gym);
      // Before anything else, and with no wait between this check and the write.
      needAction(coachOf(snapshot(rt.data()), a.user.id), action.type);
      const input = rt.parse(trainerAction, action);
      return rt.write((d) => {
        rt.sameGym(d, gym);
        const coaching = (d.coaching ??= snapshot(d));
        const me = d.users.find((u) => u.id === a.user.id)!;
        const r = (me.trainer ??= recordFor(undefined, me.id, a.now));
        lapse(r, a.now);
        apply(d, coaching, me, r, input, a.now);
        return view(d, coaching, r, a);
      });
    },
  };
}
