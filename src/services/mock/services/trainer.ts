// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The Trainer Portal's demo service. A trainer reads and changes only their own record, stored with
// their user. Owner and member answers (approvals, accepting a recommendation) are never invented:
// what the trainer sends stays "waiting".

import { bookingChecks, dayOf, hasLapsed, HOUR, isLate, MINUTE, NO_SHOW_MINUTES, openShift, rangeProblem, recommendationEnds } from "@/lib/trainer/rules";
import { trainerAction, type TrainerAction, type TrainerRecord, type TrainerService, type TrainerView } from "@/services/contracts/trainer";
import { exerciseCatalogue, packOffers, seededTrainer } from "@/services/fixtures/trainer";
import type { GymId, IsoInstant } from "@/types/primitives";
import type { z } from "zod";
import { fail } from "../rules/fail";
import { DEFAULT_USERNAMES, isTrainerTemporaryPassword } from "./auth";
import { copy, type Actor, type Runtime } from "../runtime/context";
import type { DemoData, UserRecord } from "../store/records";

const RESERVED = ["admin", "owner", "musclehub", "support", "trainer", "reception", "coach", "fit"];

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

  const view = (r: TrainerRecord, a: Actor, d: DemoData): TrainerView => copy({ ...r, name: a.user.fullName, email: a.user.email, gym: d.gym.name, now: a.now, offers: packOffers, exercises: exerciseCatalogue });

  const taken = (d: DemoData, username: string, me: UserRecord) =>
    RESERVED.includes(username) || username in DEFAULT_USERNAMES || d.users.some((u) => u.id !== me.id && u.trainer?.profile.username === username) || d.users.some((u) => u.trainer?.clients.some((c) => c.username === username));

  function apply(d: DemoData, me: UserRecord, r: TrainerRecord, input: z.output<typeof trainerAction>, now: IsoInstant) {
    const today = dayOf(now);
    const find = <T extends { id: string }>(rows: T[], id: string): T => rows.find((x) => x.id === id) ?? fail("NOT_FOUND");
    const booking = (id: string, ...allowed: string[]) => {
      const b = find(r.bookings, id);
      if (!allowed.includes(b.status)) fail("VALIDATION", { status: b.status });
      return b;
    };
    const settle = (b: TrainerRecord["bookings"][number], status: typeof b.status, reason: string | null = null) => Object.assign(b, { status, decided: now, reason });

    switch (input.type) {
      case "password": {
        if (me.onboarding !== "password") fail("FORBIDDEN");
        if (input.password !== input.confirm) fail("VALIDATION", undefined, { confirm: "Passwords don’t match." });
        const weak = ["1234567890", "password123", "qwerty12345", me.email].map((x) => x.toLowerCase());
        if (isTrainerTemporaryPassword(input.password) || weak.includes(input.password.toLowerCase())) fail("VALIDATION", undefined, { password: "Choose a different, less common password." });
        me.onboarding = "profile"; // the password itself is discarded (C-53 D2)
        return;
      }
      case "username": {
        // C-69: chosen once, during setup. Later changes go through the owner.
        if (me.onboarding !== "profile" || r.profile.username) fail("FORBIDDEN");
        if (taken(d, input.username, me)) fail("VALIDATION", undefined, { username: `${input.username} is taken.` });
        r.profile.username = input.username;
        return;
      }
      case "profile":
        if (me.onboarding === "password" || !r.profile.username) fail("FORBIDDEN");
        Object.assign(r.profile, input.value);
        delete me.onboarding;
        return;
      case "certify":
        r.profile.certifications.push({ ...input.value, id: rt.newId(), verified: false });
        return;
      case "scan": {
        const open = openShift(r);
        if (open) open.out = now;
        else r.shifts.unshift({ id: rt.newId(), date: today, in: now, out: null, leave: false });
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
        const failed = bookingChecks(b, r, now).filter((c) => !c.ok);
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
          const checks = bookingChecks({ ...b, start }, r, now).filter((c) => !c.ok && c.key !== "sessions");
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
        find(r.clients, input.clientId);
        r.notes.unshift({ id: rt.newId(), clientId: input.clientId, text: input.text, visibility: input.visibility, at: now });
        return;
      case "remind":
        find(r.packs, input.packId).reminded = now;
        return;
      case "ask-share":
        find(r.clients, input.clientId).askedToShare = true;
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
        find(r.clients, input.clientId);
        const t = find(r.templates, input.templateId);
        if (r.recommendations.some((x) => x.clientId === input.clientId && x.templateId === t.id && x.status === "waiting" && recommendationEnds(x.sent) >= today)) fail("VALIDATION", undefined, { templateId: "This workout is already waiting for them." });
        r.recommendations.unshift({ id: rt.newId(), clientId: input.clientId, templateId: t.id, name: t.name, mode: input.mode, day: input.day, message: input.message, sent: now, status: "waiting", decided: null });
        return;
      }
      case "recommendation-message":
      case "withdraw-recommendation": {
        const x = find(r.recommendations, input.id);
        if (x.status !== "waiting") fail("VALIDATION");
        if (input.type === "recommendation-message") x.message = input.message;
        else Object.assign(x, { status: "withdrawn", decided: now });
        return;
      }
      case "log": {
        const l = find(r.logs, input.id);
        if (!find(r.clients, l.clientId).sharesLogs) fail("FORBIDDEN"); // TR-3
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
        const sets = r.live?.sets[input.exercise] ?? fail("NOT_FOUND");
        sets.push({ weight: input.weight, reps: input.reps });
        return;
      }
      case "finish": {
        if (!r.live) fail("NOT_FOUND");
        const b = find(r.bookings, r.live.bookingId);
        const t = find(r.templates, r.live.templateId);
        const { sets, started } = r.live;
        r.live = null;
        if (b.status === "confirmed") settle(b, "completed");
        const entries = t.exercises.flatMap((e, i) => (sets[i]?.length ? [{ name: e.name, sets: sets[i].map((s) => (s.weight ? `${s.weight} kg × ${s.reps}` : `${s.reps}${e.unit === "s" ? " s" : ""}`)).join(" · "), highlight: null }] : []));
        const pack = find(r.packs, b.packId);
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
      const saved = a.user.trainer;
      if (saved && !lapse(copy(saved), a.now)) return view(saved, a, rt.data());
      return rt.write((d) => {
        const me = d.users.find((u) => u.id === a.user.id)!;
        const r = (me.trainer ??= seededTrainer(a.now));
        lapse(r, a.now);
        return view(r, a, d);
      });
    },
    async usernameFree(gym, username) {
      await rt.enter();
      const a = trainer(gym);
      return !taken(rt.data(), username.toLowerCase(), a.user);
    },
    async update(gym, action: TrainerAction) {
      await rt.enter();
      const a = trainer(gym);
      const input = rt.parse(trainerAction, action);
      return rt.write((d) => {
        rt.sameGym(d, gym);
        const me = d.users.find((u) => u.id === a.user.id)!;
        const r = (me.trainer ??= seededTrainer(a.now));
        // Suspended and closed accounts can look but not act; a pending one may finish its profile.
        if (r.status !== "active" && !(r.status === "pending" && (input.type === "profile" || input.type === "certify"))) fail("FORBIDDEN");
        lapse(r, a.now);
        apply(d, me, r, input, a.now);
        return view(r, a, d);
      });
    },
  };
}
