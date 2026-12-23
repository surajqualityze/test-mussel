// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B): row-level
// security must repeat every rule here on the server, because anyone can edit what a browser stores.
//
// Who may open the Trainer Portal, and what belongs to them. The owner's record (`coaching.coaches`) is the
// only source of approval; nothing the trainer's side stores can grant access. No record means no access.

import { dayOf } from "@/lib/trainer/rules";
import type { Coach, Coaching, Offer } from "@/services/contracts/coaching";
import type { ClientPack, PackCategory, PackOffer, TrainerAction, TrainerClient, TrainerRecord, TrainerStatus } from "@/services/contracts/trainer";
import { personas } from "@/services/fixtures/people";
import { newTrainer, packOffers, seededTrainer } from "@/services/fixtures/trainer";
import type { IsoInstant, UserId } from "@/types/primitives";
import { validityOf } from "../runtime/mappers";
import type { DemoData, MemberRecord } from "../store/records";
import { fail } from "../rules/fail";

/** The one account that owns the invented portfolio from Figma. Every other trainer starts empty. */
export const isDemoTrainer = (id: UserId) => id === personas.find((p) => p.key === "trainer")!.userId;

const SETUP: readonly TrainerAction["type"][] = ["username", "profile"];
const PENDING: readonly TrainerAction["type"][] = ["profile", "certify"];

/** The caller's own record from the owner's list. FORBIDDEN without one, or before the invitation is accepted. */
export function coachOf(coaching: Coaching, id: UserId): Coach & { status: TrainerStatus } {
  const coach = coaching.coaches.find((c) => c.id === id);
  if (!coach || coach.status === "invited") fail("FORBIDDEN");
  return coach as Coach & { status: TrainerStatus };
}

/** Refuses every action the account state doesn't name. Only an approved trainer may do the rest. */
export function needAction(coach: Pick<Coach, "status">, type: TrainerAction["type"]): void {
  const ok = coach.status === "active" ? !SETUP.includes(type) || type === "profile" : coach.status === "setup_incomplete" ? SETUP.includes(type) : coach.status === "pending_approval" ? PENDING.includes(type) : false;
  if (!ok) fail("FORBIDDEN", { status: coach.status });
}

/** What the trainer saved, or a new empty record. Only the demo trainer ever gets the demo portfolio. */
export const recordFor = (saved: TrainerRecord | undefined, id: UserId, now: IsoInstant): TrainerRecord => saved ?? (isDemoTrainer(id) ? seededTrainer(now) : newTrainer(now));

/** All that a trainer who isn't approved gets back: their own profile. */
export const closedRecord = (r: TrainerRecord, now: IsoInstant): TrainerRecord => ({ ...newTrainer(now), joined: r.joined, profile: r.profile, templates: [] });

const words: [RegExp, PackCategory][] = [[/strength/i, "strength"], [/weight/i, "weight"], [/muscle/i, "muscle"], [/functional/i, "functional"], [/sport/i, "sports"], [/mobility|rehab/i, "mobility"], [/personal/i, "personal"]];
/** The owner's free text as one of the portal's fixed categories. */
const category = (text: string): PackCategory => words.find(([word]) => word.test(text))?.[1] ?? "custom";
const sameTerms = (a: PackOffer, b: Offer) => a.category === category(b.category) && a.sessions === b.sessions && a.months === b.months && a.buddy === (b.type === "Buddy");
const offerId = (o: Offer, me: UserId) => (isDemoTrainer(me) && packOffers.find((p) => sameTerms(p, o))?.id) || o.id;
/** Paise in the owner's record, rupees in the portal. */
const price = (o: Offer) => (o.price === null ? null : o.price / 100);

/** The active packages the owner lets this trainer sell. The demo trainer also keeps the packs shown in Figma. */
export function offersFor(coaching: Coaching, me: UserId): PackOffer[] {
  const mine = coaching.offers.filter((o) => o.active && o.coaches.includes(me));
  const demo = isDemoTrainer(me) ? packOffers.map((p) => { const own = mine.find((o) => sameTerms(p, o)); return own ? { ...p, price: price(own) } : p; }) : [];
  return [...demo, ...mine.filter((o) => !demo.some((p) => sameTerms(p, o))).map((o) => ({ id: o.id, sessions: o.sessions, months: o.months, category: category(o.category), buddy: o.type === "Buddy", price: price(o) }))];
}

/** The package number the portal shows. shortcut: 8 hex digits of the sale id, use a gym-wide number when the backend has one. */
const packCode = (id: string) => `PT-${id.slice(0, 8).toUpperCase()}`;

function clientFrom(d: DemoData, m: MemberRecord, r: TrainerRecord, now: IsoInstant): TrainerClient {
  const plan = validityOf(d, m.id, dayOf(now));
  const visit = d.sessions.filter((s) => s.memberId === m.id).map((s) => s.gymDate).sort().at(-1);
  return {
    // Members have no usernames, stated goals or shared logs in this demo: say so instead of inventing them.
    id: m.id, name: m.fullName, username: "", memberCode: m.memberCode, plan: plan.planName ?? "", planUntil: plan.effectiveEndDate, joined: m.joinedOn, phone: m.phone ?? "",
    sharesLogs: false, askedToShare: !!r.asked?.includes(m.id), lastVisit: visit ?? null, currentPlan: "Not shared", goal: "Not shared",
  };
}

/**
 * The record cut down to what belongs to this trainer today: people the owner assigned to them
 * (`coaching.links` without an end date) and those people's paid packages, plus the demo portfolio for its
 * one owner. Rows about anyone else are dropped, whatever the stored record says. The rows are the
 * draft's own objects, so an action can change what it finds here and nothing it doesn't.
 */
export function scoped(d: DemoData, coaching: Coaching, me: UserId, r: TrainerRecord, now: IsoInstant): TrainerRecord {
  const demo = isDemoTrainer(me);
  const assigned = coaching.links.filter((l) => l.coachId === me && !l.ended).flatMap((l) => d.members.filter((m) => m.id === l.memberId && !m.anonymizedAt));
  const clients = [...(demo ? r.clients : []), ...assigned.map((m) => clientFrom(d, m, r, now))];
  const mine = new Set(clients.map((c) => c.id));
  const sold = coaching.requests.filter((p) => p.coachId === me && p.paid && !p.cancelledAt).map((p): ClientPack => ({
    id: packCode(p.id), clientIds: [p.memberId, ...(p.buddyId ? [p.buddyId] : [])].filter((id) => mine.has(id)), offerId: offerId(p.terms, me), category: category(p.terms.category),
    sessions: p.terms.sessions, start: p.paid!.on, expires: p.paid!.expires, reminded: r.reminded?.[packCode(p.id)] ?? null,
  }));
  const packs = [...(demo ? r.packs : []), ...sold].filter((p) => p.clientIds.length > 0 && p.clientIds.every((id) => mine.has(id)));
  const bookings = r.bookings.filter((b) => packs.some((p) => p.id === b.packId));
  const theirs = <T extends { clientId: string }>(rows: T[]) => rows.filter((x) => mine.has(x.clientId));
  // The desk scanner's shifts are the only live list; the demo trainer's earlier weeks come from Figma.
  const shifts = (coaching.shifts ?? []).filter((s) => s.coach === me).map((s) => ({ id: s.id, date: dayOf(s.start), in: s.start, out: s.end, leave: false })).reverse();
  return {
    ...r, clients, packs, bookings, shifts: [...shifts, ...r.shifts], notes: theirs(r.notes), logs: theirs(r.logs), recommendations: theirs(r.recommendations),
    live: r.live && bookings.some((b) => b.id === r.live!.bookingId) ? r.live : null,
  };
}
