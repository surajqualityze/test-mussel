// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
import {
  coachInput,
  coachSchema,
  usernameSchema,
  type Coach,
  packageInput,
  ptPayment,
  type CoachingService,
  type Coaching,
  type Purchase,
} from "@/services/contracts/coaching";
import { reasonSchema } from "@/services/contracts/common";
import type { GymId, IsoInstant, MemberId, UserId } from "@/types/primitives";
import type { Actor, Runtime } from "../runtime/context";
import { copy } from "../runtime/context";
import type { DemoData } from "../store/records";
import { TRAINER_INVITE_MS } from "../rules/invites";
import { addToOutbox, linkToken } from "../runtime/outbox";
import { personas } from "@/services/fixtures/people";
import { endDateForMonths } from "../rules/calendar";
import { fail } from "../rules/fail";

// Existing demo exports predate PT. Use the fixture trainer's identity and the reference shift.
export function snapshot(d: DemoData): Coaching {
  if (d.coaching) return d.coaching;
  const coaches = d.staff
    .filter((s) => s.role === "trainer")
    .map((s) => {
      const user = d.users.find((u) => u.id === s.userId)!;
      return coachSchema.parse({
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        username: user.id === personas.find((p) => p.key === "trainer")?.userId ? "bharat.trains" : "coach." + user.id.slice(-8),
        shiftStart: "07:00",
        shiftEnd: "15:00",
        capacity: 18,
        offersPt: true,
        status: s.isActive ? "active" : "inactive",
      });
    });
  return { coaches, offers: [], requests: [], credits: [], links: [], events: [] };
}

/** Usernames are compared with every trainer, invited ones too. */
function free(b: Coaching, username: string, id?: UserId) {
  if (b.coaches.some((c) => c.id !== id && c.username === username))
    fail("VALIDATION", undefined, { username: "This username is already taken. Try another." });
}

function waiting(p: Purchase, now: IsoInstant) {
  return !p.paid && !p.cancelledAt && (!p.deadline || p.deadline > now);
}

function link(d: DemoData, b: Coaching, memberId: MemberId, coachId: UserId, now: IsoInstant) {
  const trainer = b.coaches.find((c) => c.id === coachId && c.status === "active");
  if (!trainer || !d.members.some((m) => m.id === memberId && m.status === "active" && !m.anonymizedAt)) fail("VALIDATION");
  const active = b.links.filter((l) => !l.ended && l.coachId === coachId);
  if (active.some((l) => l.memberId === memberId)) return;
  if (active.length >= trainer.capacity) fail("VALIDATION", undefined, { trainer: "This trainer is at capacity." });
  b.links.push({ coachId, memberId, started: now, ended: null });
}

export function createCoaching(rt: Runtime): CoachingService {
  async function enter(gym: GymId, permission: "members.view" | "staff.manage" | "payments.create" | "plans.manage") {
    await rt.enter();
    const a = rt.actor(gym);
    rt.need(a, permission);
    return a;
  }
  function write<T>(gym: GymId, actor: Actor, action: string, record: string, fn: (b: Coaching, d: DemoData) => T, reason = "") {
    return rt.write((d) => {
      rt.sameGym(d, gym);
      const b = (d.coaching ??= snapshot(d));
      const result = fn(b, d);
      b.events.push({ actor: actor.user.id, at: actor.now, action, record, reason });
      return copy(result);
    });
  }
  const nameOf = (id: UserId) => snapshot(rt.data()).coaches.find((c) => c.id === id)?.fullName ?? "Trainer";
  const newInvite = (now: IsoInstant) => ({ id: rt.newId(), sentAt: now, expiresAt: new Date(Date.parse(now) + TRAINER_INVITE_MS).toISOString() as IsoInstant });
  function invited(b: Coaching, id: UserId) {
    const coach = b.coaches.find((c) => c.id === id);
    if (!coach) fail("NOT_FOUND");
    if (coach.status !== "invited") fail("VALIDATION", undefined, { invite: "This invitation was already accepted." });
    return coach;
  }
  function self(a: Actor, b: Coaching) {
    const coach = a.roles.includes("trainer") && b.coaches.find((c) => c.id === a.user.id);
    if (!coach) fail("FORBIDDEN");
    return coach;
  }
  // shortcut: the link opens the admin-hosted page, move it to /trainer/invite when the trainer branch lands.
  function send(gymId: GymId, coach: Coach, now: IsoInstant) {
    const token = linkToken(rt.randomBytes);
    addToOutbox(rt.storage, {
      id: coach.invite!.id,
      gymId,
      toEmail: coach.email,
      template: "trainer_invite",
      now,
      payload: { token, coachId: coach.id, fullName: coach.fullName, link: "/admin/trainer-invite?token=" + token, demoNotice: "Demo only. No email was sent." },
    });
  }
  return {
    async mine(gym) {
      await rt.enter();
      const { fullName, username, status } = self(rt.actor(gym), snapshot(rt.data()));
      return { fullName, username, status };
    },
    async finishSetup(gym, input) {
      await rt.enter();
      const a = rt.actor(gym);
      const username = rt.parse(usernameSchema, input);
      write(gym, a, "Trainer submitted for approval", a.user.fullName, (b) => {
        const coach = self(a, b);
        if (coach.status !== "setup_incomplete") fail("FORBIDDEN");
        free(b, username, coach.id);
        coach.username = username;
        coach.status = "pending_approval";
      });
    },
    async resendInvite(gym, id) {
      const a = await enter(gym, "staff.manage");
      const invite = newInvite(a.now);
      const coach = write(gym, a, "Trainer invite resent", nameOf(id), (b) => Object.assign(invited(b, id), { invite }));
      send(gym, coach, a.now);
    },
    async revokeInvite(gym, id, reason) {
      const a = await enter(gym, "staff.manage");
      const note = rt.parse(reasonSchema(), reason);
      write(gym, a, "Trainer invite revoked", nameOf(id), (b) => {
        const coach = invited(b, id);
        if (!coach.invite) fail("VALIDATION");
        coach.invite = null;
      }, note);
    },
    async management(gym) {
      await enter(gym, "staff.manage");
      return copy(snapshot(rt.data()));
    },
    async desk(gym) {
      const a = await enter(gym, "payments.create");
      const b = snapshot(rt.data());
      return copy({
        coaches: b.coaches.filter((c) => c.status === "active" && c.offersPt).map(({ id, fullName }) => ({ id, fullName })),
        offers: b.offers.filter((o) => o.active && o.price !== null),
        requests: b.requests.filter((r) => waiting(r, a.now)),
      });
    },
    async packages(gym, member) {
      await enter(gym, "members.view");
      const b = snapshot(rt.data());
      return copy(
        b.requests
          .filter((r) => r.paid && !r.cancelledAt && (r.memberId === member || r.buddyId === member))
          .map((r) => ({
            ...r,
            credits: b.credits.filter((c) => c.purchase === r.id),
            coachName: b.coaches.find((c) => c.id === r.coachId)?.fullName ?? "Former trainer",
          })),
      );
    },
    async trainer(gym, input, id) {
      const a = await enter(gym, "staff.manage");
      const profile = rt.parse(coachInput, input);
      const before = id && snapshot(rt.data()).coaches.find((c) => c.id === id);
      const moved = !!before && before.email !== profile.email;
      const invite = !id || moved ? newInvite(a.now) : undefined;
      const coach = write(gym, a, !id ? "Trainer invited" : moved ? "Trainer email corrected" : "Trainer edited", profile.fullName, (b, d) => {
        const current = b.coaches.find((c) => c.id === id);
        if (id && !current) fail("NOT_FOUND");
        free(b, profile.username, id);
        if (b.coaches.some((c) => c.id !== id && c.email === profile.email) || d.users.some((u) => u.id !== id && u.email === profile.email))
          fail("VALIDATION", undefined, { email: "This email is already in use." });
        if (!current) {
          const added = rt.parse(coachSchema, { ...profile, id: rt.newId(), status: "invited", invite });
          b.coaches.push(added);
          return added;
        }
        // After acceptance the email is the trainer's sign-in: only a verified change may move it.
        if (current.email !== profile.email && current.status !== "invited")
          fail("VALIDATION", undefined, { email: "The email can’t be changed after the invitation is accepted." });
        if (current.username !== profile.username && current.status === "setup_incomplete")
          fail("VALIDATION", undefined, { username: "The trainer is choosing their username now." });
        if (b.links.filter((l) => !l.ended && l.coachId === id).length > profile.capacity)
          fail("VALIDATION", undefined, { capacity: "This trainer already has more clients than that." });
        const user = d.users.find((u) => u.id === id);
        if (user) user.fullName = profile.fullName;
        return Object.assign(current, profile, invite && { invite });
      });
      if (invite) send(gym, coach, a.now);
      return coach;
    },
    async status(gym, id, status, reason) {
      const a = await enter(gym, "staff.manage");
      const note = rt.parse(reasonSchema(), reason);
      const from = snapshot(rt.data()).coaches.find((c) => c.id === id)?.status;
      const action =
        status === "active" ? (from === "pending_approval" ? "Trainer approved" : "Trainer reactivated")
        : status === "suspended" ? "Trainer suspended"
        : "Trainer deactivated";
      write(gym, a, action, nameOf(id), (b) => {
        const coach = b.coaches.find((c) => c.id === id);
        if (!coach) fail("NOT_FOUND");
        const allowed: Record<Coach["status"], Coach["status"][]> = {
          invited: [],
          setup_incomplete: ["inactive"],
          pending_approval: ["active", "inactive"],
          active: ["suspended", "inactive"],
          suspended: ["active", "inactive"],
          inactive: ["active"],
        };
        if (!allowed[coach.status].includes(status)) fail("VALIDATION");
        if (status === "inactive" && b.links.some((l) => l.coachId === id && !l.ended))
          fail("VALIDATION", undefined, { clients: "Reassign or close active clients first." });
        coach.status = status;
      }, note);
    },
    async assign(gym, memberId, to, previous) {
      const a = await enter(gym, "staff.manage");
      write(gym, a, "Client assignment", memberId, (b, d) => {
        if (previous) {
          const current = b.links.find((l) => l.memberId === memberId && l.coachId === previous && !l.ended);
          if (!current || previous === to) fail("VALIDATION");
          current.ended = a.now;
        }
        if (to) link(d, b, memberId, to, a.now);
        else if (!previous) fail("VALIDATION");
      });
    },
    async offer(gym, input, id) {
      const a = await enter(gym, "plans.manage");
      const data = rt.parse(packageInput, input);
      return write(gym, a, "PT package saved", data.category, (b) => {
        if (data.coaches.some((key) => !b.coaches.some((c) => c.id === key && c.offersPt && c.status === "active")))
          fail("VALIDATION");
        const current = b.offers.find((o) => o.id === id);
        if (id && !current) fail("NOT_FOUND");
        if (current) return Object.assign(current, data);
        const added = { ...data, id: rt.newId(), active: true };
        b.offers.push(added);
        return added;
      });
    },
    async toggle(gym, id, active) {
      const a = await enter(gym, "plans.manage");
      write(gym, a, active ? "PT package activated" : "PT package deactivated", id, (b) => {
        const offer = b.offers.find((o) => o.id === id);
        if (!offer || offer.active === active || typeof active !== "boolean") fail("VALIDATION");
        offer.active = active;
        if (!active)
          for (const r of b.requests) {
            if (r.terms.id === id && waiting(r, a.now) && !r.deadline)
              r.deadline = new Date(Date.parse(a.now) + 86400000).toISOString() as IsoInstant;
          }
      });
    },
    async request(gym, id, coachId, memberId, buddyId) {
      const a = await enter(gym, "payments.create");
      return write(gym, a, "PT requested", memberId, (b, d) => {
        const terms = b.offers.find((o) => o.id === id && o.active && o.price && o.coaches.includes(coachId));
        if (!terms || !b.coaches.some((c) => c.id === coachId && c.status === "active" && c.offersPt)) fail("VALIDATION");
        if ((terms.type === "Buddy") !== !!buddyId || buddyId === memberId) fail("VALIDATION");
        for (const key of buddyId ? [memberId, buddyId] : [memberId])
          if (!d.members.some((m) => m.id === key && !m.anonymizedAt && m.status === "active")) fail("VALIDATION");
        if (b.requests.some((r) => waiting(r, a.now) && r.terms.id === id && r.memberId === memberId && r.coachId === coachId))
          fail("VALIDATION", undefined, { member: "Payment is already pending." });
        const request = {
          id: rt.newId(),
          coachId,
          memberId,
          buddyId,
          terms: copy(terms),
          requestedAt: a.now,
          requestedBy: a.user.id,
          deadline: null,
          paid: null,
          cancelledAt: null,
        };
        b.requests.push(request);
        return request;
      });
    },
    async cancel(gym, id) {
      const a = await enter(gym, "payments.create");
      write(gym, a, "PT request cancelled", id, (b) => {
        const item = b.requests.find((r) => r.id === id);
        if (!item || !waiting(item, a.now)) fail("VALIDATION");
        item.cancelledAt = a.now;
      });
    },
    async pay(gym, id, payment) {
      const a = await enter(gym, "payments.create");
      const p = rt.parse(ptPayment, payment);
      return write(gym, a, "PT payment", id, (b, d) => {
        const item = b.requests.find((r) => r.id === id);
        if (!item || !waiting(item, a.now) || p.amount !== item.terms.price) fail("VALIDATION");
        link(d, b, item.memberId, item.coachId, a.now);
        if (item.buddyId) link(d, b, item.buddyId, item.coachId, a.now);
        item.paid = { ...p, on: a.today, expires: endDateForMonths(a.today, item.terms.months), by: a.user.id };
        b.credits.push({ purchase: id, delta: item.terms.sessions, at: a.now, by: a.user.id, reason: "grant" });
        return item;
      });
    },
  };
}
