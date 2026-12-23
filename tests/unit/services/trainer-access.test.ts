// Who may use the Trainer Portal and what each trainer can reach. Mostly things that must be refused.

import { describe, expect, it } from "vitest";
import { dayOf, HOUR } from "@/lib/trainer/rules";
import type { TrainerAction } from "@/services/contracts/trainer";
import { DEMO_PASSWORD } from "@/services/fixtures/demo-password";
import { trainerStates } from "@/services/fixtures/people";
import { readOutbox } from "@/services/mock/runtime/outbox";
import { coachInput } from "@/services/contracts/coaching";
import type { UserId } from "@/types/primitives";
import { demo, gymId, rejects, type Demo } from "./helpers";

const PASSWORD = "DemoTrainer789";
const profile = { photo: null, bio: "I coach strength for beginners.", specialisations: ["Strength Training" as const], languages: ["English" as const], experience: "3–5 years" as const };
const PRIVATE = ["clients", "packs", "bookings", "notes", "logs", "recommendations", "templates", "notifications", "shifts", "timeOff", "corrections", "offers", "exercises"] as const;

const as = (d: Demo, email: string) => d.services.auth.signIn({ email, password: PASSWORD, portal: "trainer" });
async function invite(d: Demo, name: string) {
  await d.signIn("owner");
  const slug = name.toLowerCase();
  const coach = await d.services.coaching.trainer(gymId, coachInput.parse({ fullName: `${name} Coach`, username: `${slug}.trains`, email: `${slug}@example.com`, offersPt: true, capacity: 10, shiftStart: "06:00", shiftEnd: "12:00" }));
  return { ...coach, token: String(readOutbox(d.storage).filter((e) => e.toEmail === coach.email).at(-1)!.payload.token) };
}
async function finish(d: Demo, coach: { username: string }) {
  await d.services.trainer.update(gymId, { type: "username", username: coach.username });
  return d.services.trainer.update(gymId, { type: "profile", value: profile });
}
async function approved(d: Demo, name: string) {
  const coach = await invite(d, name);
  await d.services.auth.acceptInvite({ token: coach.token, password: PASSWORD, confirmPassword: PASSWORD });
  await finish(d, coach);
  await d.signIn("owner");
  await d.services.coaching.status(gymId, coach.id, "active", "Approved staff");
  return coach;
}
const members = async (d: Demo) => {
  const linked = new Set((await d.services.coaching.management(gymId)).links.filter((l) => !l.ended).map((l) => l.memberId as string));
  return (await d.services.members.directory(gymId)).filter((m) => m.status === "active" && !linked.has(m.id));
};
/** The owner's desk sells a package, which assigns the member. */
async function sell(d: Demo, coachId: UserId, memberId: Parameters<Demo["services"]["coaching"]["request"]>[3]) {
  const api = d.services.coaching;
  const offer = await api.offer(gymId, { category: "Strength", type: "Single", coaches: [coachId], sessions: 12, minutes: 60, months: 2, price: 1440000 });
  const order = await api.request(gymId, offer.id, coachId, memberId, null);
  await api.pay(gymId, order.id, { amount: 1440000, method: "cash", reference: null });
}
/** One harmless example of every kind of action. */
const actions: TrainerAction[] = [
  { type: "username", username: "someone.else" }, { type: "profile", value: profile }, { type: "scan" }, { type: "read", id: null }, { type: "confirm", id: "x" }, { type: "cancel", id: "x", reason: "No" }, { type: "complete", id: "x" },
  { type: "note", clientId: "sara", text: "Hi", visibility: "private" }, { type: "remind", packId: "PT-0142" }, { type: "ask-share", clientId: "sara" }, { type: "start", id: "x", templateId: "upper" }, { type: "finish" },
  { type: "recommend", clientId: "sara", templateId: "upper", mode: "replace", day: 0, message: "" }, { type: "hours", day: 0, ranges: [] },
];
const allowed = async (d: Demo) => {
  const names: string[] = [];
  for (const action of actions) await d.services.trainer.update(gymId, action).then(() => names.push(action.type), (e: { code: string }) => { if (e.code !== "FORBIDDEN") names.push(action.type); });
  return names;
};

describe("approval", () => {
  it("opens nothing until the owner approves, whatever the trainer calls", async () => {
    const d = demo();
    const coach = await invite(d, "Meera");
    await rejects(as(d, coach.email), "INVALID_CREDENTIALS"); // invited: no account yet
    await rejects(as(d, coach.username), "INVALID_CREDENTIALS");
    await d.services.auth.acceptInvite({ token: coach.token, password: PASSWORD, confirmPassword: PASSWORD });
    const portal = d.services.trainer;

    const incomplete = await portal.read(gymId);
    expect(incomplete).toMatchObject({ status: "setup_incomplete", setup: "username", profile: { username: "meera.trains" } });
    for (const key of PRIVATE) expect(incomplete[key], key).toEqual([]);
    expect(await allowed(d)).toEqual(["username", "profile"]); // in that order, and nothing else
  });

  it("keeps a pending trainer to their own profile", async () => {
    const d = demo();
    const coach = await invite(d, "Meera");
    await d.services.auth.acceptInvite({ token: coach.token, password: PASSWORD, confirmPassword: PASSWORD });
    await rejects(d.services.trainer.update(gymId, { type: "profile", value: profile }), "FORBIDDEN");
    const pending = await finish(d, coach);
    expect(pending).toMatchObject({ status: "pending_approval", setup: null });
    for (const key of PRIVATE) expect(pending[key], key).toEqual([]);
    expect(await allowed(d)).toEqual(["profile"]);
    await rejects(d.services.trainer.usernameFree(gymId, "another.name"), "FORBIDDEN");
  });

  it("ends access at once when the owner suspends or closes the account, and gives it back on return", async () => {
    const d = demo();
    const coach = await approved(d, "Meera");
    const [member] = await members(d);
    await d.services.coaching.assign(gymId, member!.id, coach.id);
    await as(d, coach.email);
    expect((await d.services.trainer.read(gymId)).clients.map((c) => c.id)).toEqual([member!.id]);
    await d.services.trainer.update(gymId, { type: "note", clientId: member!.id, text: "Bad knee", visibility: "private" });
    // The owner acts elsewhere while this session stays signed in.
    const setStatus = (status: "suspended" | "active") => d.store.write((x) => { x.coaching!.coaches.find((c) => c.id === coach.id)!.status = status; });
    setStatus("suspended");
    const closed = await d.services.trainer.read(gymId);
    expect(closed.status).toBe("suspended");
    expect(JSON.stringify(closed)).not.toMatch(/Bad knee/);
    for (const key of PRIVATE) expect(closed[key], key).toEqual([]);
    expect(await allowed(d)).toEqual([]);
    setStatus("active");
    expect((await d.services.trainer.read(gymId)).notes).toHaveLength(1);
  });

  it("shows each demo account its own state and nothing else", async () => {
    for (const [email, state] of Object.entries(trainerStates)) {
      const d = demo();
      await d.services.auth.signIn({ email: state.username, password: DEMO_PASSWORD, portal: "trainer" });
      const view = await d.services.trainer.read(gymId);
      expect(view).toMatchObject({ email, status: state.status, name: state.fullName });
      for (const key of PRIVATE) expect(view[key], `${email} ${key}`).toEqual([]);
      await d.signIn("owner");
      expect((await d.services.coaching.management(gymId)).coaches.filter((c) => c.email === email)).toMatchObject([{ status: state.status }]);
    }
  });

  it("denies a trainer the owner has no record of, and doesn't trust the trainer's own data", async () => {
    const d = demo();
    await d.signIn("trainer");
    const id = (await d.services.auth.getSession())!.userId;
    await d.services.trainer.update(gymId, { type: "read", id: null });
    d.store.write((x) => { x.coaching!.coaches = x.coaching!.coaches.filter((c) => c.id !== id); x.coaching!.links = []; x.coaching!.offers = []; x.coaching!.requests = []; x.coaching!.credits = []; x.coaching!.shifts = []; });
    await rejects(d.services.trainer.read(gymId), "FORBIDDEN");
    await rejects(d.services.trainer.update(gymId, { type: "scan" }), "FORBIDDEN");
    await rejects(d.services.trainer.usernameFree(gymId, "new.name"), "FORBIDDEN");
  });

  it("treats a trainer without an owner record as waiting, never approved", async () => {
    const d = demo();
    await d.services.auth.signIn({ email: "pending.trainer@musclehub.demo", password: DEMO_PASSWORD, portal: "trainer" });
    d.store.write((x) => { delete x.coaching; });
    expect(await d.services.trainer.read(gymId)).toMatchObject({ status: "pending_approval", clients: [], packs: [] });
  });
});

describe("isolation between trainers", () => {
  it("starts a new trainer empty: none of the demo trainer's people, numbers or username", async () => {
    const d = demo();
    await d.signIn("trainer");
    const demoView = await d.services.trainer.read(gymId);
    const coach = await approved(d, "Meera");
    await as(d, coach.username);
    const view = await d.services.trainer.read(gymId);
    expect(view).toMatchObject({ status: "active", clients: [], packs: [], bookings: [], logs: [], notes: [], recommendations: [], shifts: [], offers: [] });
    const text = JSON.stringify(view);
    for (const secret of ["bharat", ...demoView.clients.flatMap((c) => [c.name, c.phone])].filter(Boolean)) expect(text).not.toContain(secret);
  });

  it("shows only assigned members, from the day they are assigned until the day it ends", async () => {
    const d = demo();
    const [a, b] = [await approved(d, "Meera"), await approved(d, "Rohit")];
    const [one, two, three] = await members(d);
    await sell(d, a.id, one!.id);
    await sell(d, b.id, two!.id);
    await d.services.coaching.assign(gymId, three!.id, b.id);

    await as(d, a.email);
    const mine = await d.services.trainer.read(gymId);
    expect(mine.clients.map((c) => c.id)).toEqual([one!.id]);
    expect(mine.packs).toMatchObject([{ clientIds: [one!.id], sessions: 12, category: "strength" }]);
    expect(mine.offers).toHaveLength(1);
    expect(JSON.stringify(mine)).not.toContain(two!.fullName);
    expect(JSON.stringify(mine)).not.toContain(three!.fullName);
    await as(d, b.email);
    expect((await d.services.trainer.read(gymId)).clients.map((c) => c.id).sort()).toEqual([two!.id, three!.id].sort());

    // Moving the member moves the access: their notes and package leave with them.
    await as(d, a.email);
    await d.services.trainer.update(gymId, { type: "note", clientId: one!.id, text: "Bad knee", visibility: "private" });
    await d.signIn("owner");
    await d.services.coaching.assign(gymId, one!.id, b.id, a.id);
    await as(d, a.email);
    expect(await d.services.trainer.read(gymId)).toMatchObject({ clients: [], packs: [], notes: [] });
    await rejects(d.services.trainer.update(gymId, { type: "note", clientId: one!.id, text: "Still here?", visibility: "private" }), "NOT_FOUND");
    await as(d, b.email);
    expect(JSON.stringify(await d.services.trainer.read(gymId))).not.toContain("Bad knee");
  });

  it("refuses every action on another trainer's records, even with the right ids", async () => {
    const d = demo();
    await d.signIn("trainer");
    const theirs = await d.services.trainer.read(gymId);
    const [pending, confirmed] = ["pending", "confirmed"].map((s) => theirs.bookings.find((x) => x.status === s)!);
    const own = theirs.templates.find((t) => t.mine)!;
    const [waiting, log] = [theirs.recommendations.find((r) => r.status === "waiting")!, theirs.logs[0]!];
    const [a, b] = [await approved(d, "Meera"), await approved(d, "Rohit")];
    const [member] = await members(d);
    await sell(d, b.id, member!.id);
    await as(d, b.email);
    const packId = (await d.services.trainer.read(gymId)).packs[0]!.id;
    await d.services.trainer.update(gymId, { type: "leave", from: dayOf(d.clock.now), to: dayOf(d.clock.now), reason: "Trip" });
    const leave = (await d.services.trainer.read(gymId)).timeOff[0]!;

    await as(d, a.email);
    const before = JSON.stringify(d.store.getSnapshot().data.users.filter((u) => u.id !== a.id));
    const attempts: TrainerAction[] = [
      { type: "confirm", id: pending!.id }, { type: "decline", id: pending!.id, reason: "Other", message: "" }, { type: "suggest", id: pending!.id, times: [new Date(Date.parse(d.clock.now) + 48 * HOUR).toISOString() as never], message: "" },
      { type: "cancel", id: confirmed!.id, reason: "No" }, { type: "complete", id: confirmed!.id }, { type: "no-show", id: confirmed!.id }, { type: "review", id: confirmed!.id }, { type: "start", id: confirmed!.id, templateId: "upper" },
      { type: "note", clientId: "sara", text: "Hi", visibility: "private" }, { type: "ask-share", clientId: "sara" }, { type: "remind", packId: "PT-0142" }, { type: "recommend", clientId: "sara", templateId: "upper", mode: "replace", day: 0, message: "" },
      { type: "withdraw-recommendation", id: waiting.id }, { type: "recommendation-message", id: waiting.id, message: "Hi" }, { type: "log", id: log.id, comment: "Hi", note: "" }, { type: "template", id: own.id, value: { name: "Mine now", focus: "Strength", minutes: 30, exercises: own.exercises } }, { type: "duplicate", id: own.id },
      { type: "note", clientId: member!.id, text: "Hi", visibility: "private" }, { type: "ask-share", clientId: member!.id }, { type: "remind", packId }, { type: "withdraw-leave", id: leave.id }, { type: "finish" }, { type: "set", exercise: 0, weight: 1, reps: 1 },
    ];
    for (const action of attempts) await rejects(d.services.trainer.update(gymId, action), "NOT_FOUND").catch((e) => { throw new Error(`${action.type}: ${String(e)}`); });
    expect(JSON.stringify(d.store.getSnapshot().data.users.filter((u) => u.id !== a.id))).toBe(before);
  });

  it("gives trainers no way round the portal through the other services", async () => {
    const d = demo();
    const [member] = await (async () => { await d.signIn("owner"); return members(d); })();
    const coach = await approved(d, "Meera");
    await as(d, coach.email);
    const { members: people, coaching } = d.services;
    await rejects(people.directory(gymId), "FORBIDDEN");
    await rejects(people.detail(gymId, member!.id), "FORBIDDEN");
    await rejects(people.search(gymId, { query: "a", limit: 5 } as never), "FORBIDDEN");
    await rejects(coaching.management(gymId), "FORBIDDEN");
    await rejects(coaching.desk(gymId), "FORBIDDEN");
    await rejects(coaching.packages(gymId, member!.id), "FORBIDDEN");
    await rejects(coaching.status(gymId, coach.id, "active", "Approve myself"), "FORBIDDEN");
    await rejects(coaching.assign(gymId, member!.id, coach.id), "FORBIDDEN");
  });
});

describe("what the owner reads before approving", () => {
  it("shows the owner the trainer's own entries, and nobody else", async () => {
    const d = demo();
    const coach = await invite(d, "Meera");
    const read = () => d.services.coaching.submission(gymId, coach.id);
    expect(await read()).toBeNull(); // invited: no account yet
    await rejects(d.services.coaching.submission(gymId, "nobody" as UserId), "NOT_FOUND");

    await d.services.auth.acceptInvite({ token: coach.token, password: PASSWORD, confirmPassword: PASSWORD });
    await finish(d, coach);
    await rejects(read(), "FORBIDDEN"); // the trainer
    for (const persona of ["receptionist", "memberA"] as const) {
      await d.signIn(persona);
      await rejects(read(), "FORBIDDEN");
    }

    await d.signIn("owner");
    const seen = (await read())!;
    expect(seen.profile).toMatchObject({ bio: profile.bio, specialisations: profile.specialisations });
    expect(Object.keys(seen).sort()).toEqual(["corrections", "profile", "timeOff", "week"]); // no member notes, logs or bookings
  });
});
