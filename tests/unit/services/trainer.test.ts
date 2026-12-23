import { describe, expect, it } from "vitest";
import { at, bookingChecks, clientState, dayOf, HOUR, overlaps, packUse, rangeProblem, slotsFor, usesSession } from "@/lib/trainer/rules";
import { addDays } from "@/lib/iso-date";
import { DEMO_PASSWORD, firstTrainerVisit } from "@/services/fixtures/demo-password";
import type { TrainerView } from "@/services/contracts/trainer";
import { demo, gymId, rejects } from "./helpers";

/** Tuesday 8 Dec 2026, 6:52 am IST: the moment the Figma frames show. */
const FIGMA_NOW = "2026-12-08T01:22:00.000Z";
const asTrainer = async (now = FIGMA_NOW) => {
  const d = demo({ now });
  await d.signIn("trainer");
  return { ...d, portal: d.services.trainer, view: await d.services.trainer.read(gymId) };
};
const find = (v: TrainerView, pack: string, status: string) => v.bookings.find((b) => b.packId === pack && b.status === status)!;

describe("the demo portfolio", () => {
  it("matches the Figma cast on Tuesday 8 December", async () => {
    const { view } = await asTrainer();
    const today = dayOf(view.now);
    const states = view.clients.map((c) => clientState(c, view, today));
    const count = (s: string) => states.filter((x) => x === s).length;
    expect([view.clients.length, count("active") + count("expiring"), count("expiring"), count("completed"), count("inactive")]).toEqual([14, 11, 2, 2, 1]);
    expect(packUse(view.packs.find((p) => p.id === "PT-0142")!, view.bookings, today)).toMatchObject({ used: 9, left: 15 });
    expect(view.bookings.filter((b) => b.status === "pending")).toHaveLength(4);
    expect(view.bookings.filter((b) => dayOf(b.start) === today).map((b) => b.packId)).toEqual(["PT-0142", "PT-0139", "PT-0157", "PT-0118", "PT-0161"]);
  });

  it("is sound on every weekday and hour: used counts hold and no two sessions overlap", async () => {
    for (let i = 0; i < 7; i++) {
      const { view } = await asTrainer(new Date(Date.parse(FIGMA_NOW) + i * (24 * HOUR + 3.5 * HOUR)).toISOString());
      const booked = view.bookings.filter((b) => usesSession(b) || b.status === "confirmed");
      for (const [n, b] of booked.entries()) for (const other of booked.slice(n + 1)) expect(overlaps(b.start, other.start), `${b.start} ${other.start}`).toBe(false);
      expect(view.packs.map((p) => packUse(p, view.bookings, dayOf(view.now)).used)).toEqual([9, 4, 12, 11, 2, 9, 10, 5, 3, 6, 12, 36, 10]);
    }
  });

  it("is private to trainers", async () => {
    const d = demo();
    await d.signIn("memberA");
    await rejects(d.services.trainer.read(gymId), "FORBIDDEN");
    await d.signIn("owner");
    await rejects(d.services.trainer.read(gymId), "FORBIDDEN");
  });
});

describe("bookings", () => {
  it("confirms a request that passes every check, and only once", async () => {
    const { portal, view } = await asTrainer();
    const b = find(view, "PT-0142", "pending");
    expect(bookingChecks(b, view, view.now).every((c) => c.ok)).toBe(true);
    const after = await portal.update(gymId, { type: "confirm", id: b.id });
    expect(after.bookings.find((x) => x.id === b.id)!.status).toBe("confirmed");
    await rejects(portal.update(gymId, { type: "confirm", id: b.id }), "VALIDATION");
  });

  it("refuses a clash and a session after the package ends, leaving both waiting", async () => {
    const { portal, view } = await asTrainer();
    const failed = async (pack: string) => (await rejects(portal.update(gymId, { type: "confirm", id: find(view, pack, "pending").id }), "VALIDATION")).details?.checks;
    expect(await failed("PT-0152")).toEqual(["clash"]);
    expect(await failed("PT-0118")).toEqual(["expiry", "sessions"]);
    expect((await portal.read(gymId)).bookings.filter((b) => b.status === "pending")).toHaveLength(4);
  });

  it("lapses a request two hours before it starts, without using a session", async () => {
    const { portal, view, clock } = await asTrainer();
    const b = find(view, "PT-0157", "pending");
    clock.set(new Date(Date.parse(b.start) - 2 * HOUR).toISOString());
    const after = await portal.read(gymId);
    expect(after.bookings.find((x) => x.id === b.id)!.status).toBe("expired");
    expect(packUse(after.packs.find((p) => p.id === "PT-0157")!, after.bookings, dayOf(after.now)).left).toBe(12);
    await rejects(portal.update(gymId, { type: "confirm", id: b.id }), "VALIDATION");
  });

  it("charges a completed session and a no-show, never a trainer's own cancellation", async () => {
    const { portal, view, clock } = await asTrainer();
    const left = (v: TrainerView, id: string) => packUse(v.packs.find((p) => p.id === id)!, v.bookings, dayOf(v.now)).left;
    const sara = find(view, "PT-0142", "confirmed");
    const kabir = find(view, "PT-0139", "confirmed");
    const arjun = find(view, "PT-0161", "confirmed");
    await rejects(portal.update(gymId, { type: "complete", id: sara.id }), "VALIDATION"); // not started
    expect(left(await portal.update(gymId, { type: "cancel", id: arjun.id, reason: "Unwell" }), "PT-0161")).toBe(10);
    clock.set(new Date(Date.parse(kabir.start) + 14 * 60_000).toISOString());
    expect(left(await portal.update(gymId, { type: "complete", id: sara.id }), "PT-0142")).toBe(14);
    await rejects(portal.update(gymId, { type: "no-show", id: kabir.id }), "VALIDATION"); // 15 minutes haven't passed
    clock.advance(60_000);
    expect(left(await portal.update(gymId, { type: "no-show", id: kabir.id }), "PT-0139")).toBe(7);
    await rejects(portal.update(gymId, { type: "cancel", id: sara.id, reason: "x" }), "VALIDATION");
  });

  it("only suggests free times with enough notice", async () => {
    const { portal, view } = await asTrainer();
    const b = find(view, "PT-0152", "pending");
    const day = addDays(dayOf(view.now), 1);
    const free = slotsFor(day, view, view.now).find((s) => s.state === "open")!.start;
    const taken = view.bookings.find((x) => x.status === "confirmed" && dayOf(x.start) === day)!.start;
    await rejects(portal.update(gymId, { type: "suggest", id: b.id, times: [taken], message: "" }), "VALIDATION");
    await rejects(portal.update(gymId, { type: "suggest", id: b.id, times: [at(day, 180)], message: "" }), "VALIDATION");
    expect((await portal.update(gymId, { type: "suggest", id: b.id, times: [free], message: "Works better" })).bookings.find((x) => x.id === b.id)).toMatchObject({ status: "pending", suggested: [free] });
  });
});

describe("hours, leave and shift", () => {
  it("finds problems in a day's ranges", () => {
    const r = (from: string, to: string) => ({ from, to });
    expect(rangeProblem([r("06:30", "11:00"), r("17:00", "20:30")])).toBeNull();
    expect(rangeProblem([r("17:00", "18:00"), r("17:30", "20:30")])).toBe("overlap");
    expect(rangeProblem([r("11:00", "09:00")])).toBe("order");
    expect(rangeProblem([r("09:00", "09:45")])).toBe("short");
    expect(rangeProblem([r("05:00", "09:00")])).toBe("gym");
  });

  it("saves good hours, refuses overlapping ones and past leave", async () => {
    const { portal } = await asTrainer();
    await rejects(portal.update(gymId, { type: "hours", day: 2, ranges: [{ from: "17:00", to: "18:00" }, { from: "17:30", to: "20:30" }] }), "VALIDATION");
    expect((await portal.update(gymId, { type: "hours", day: 2, ranges: [] })).week[2]).toEqual([]);
    await rejects(portal.update(gymId, { type: "leave", from: "2026-12-01" as never, to: "2026-12-02" as never, reason: "Trip" }), "VALIDATION");
    expect((await portal.update(gymId, { type: "leave", from: "2026-12-15" as never, to: "2026-12-15" as never, reason: "Trip" })).timeOff[0]!.status).toBe("waiting");
  });

  it("opens one shift and closes it with the next scan", async () => {
    const { portal, clock } = await asTrainer();
    expect((await portal.update(gymId, { type: "scan" })).shifts[0]).toMatchObject({ in: FIGMA_NOW, out: null });
    clock.advance(8 * HOUR);
    const after = await portal.update(gymId, { type: "scan" });
    expect(after.shifts[0]!.out).toBe(clock.now);
    expect(after.shifts.filter((s) => s.in && !s.out)).toHaveLength(0);
  });
});

describe("workouts", () => {
  it("runs a live session from start to a completed booking and a log", async () => {
    const { portal, view, clock } = await asTrainer();
    const b = find(view, "PT-0142", "confirmed");
    await portal.update(gymId, { type: "start", id: b.id, templateId: "upper" });
    await portal.update(gymId, { type: "set", exercise: 0, weight: 16, reps: 10 });
    clock.set(new Date(Date.parse(b.start) + 50 * 60_000).toISOString());
    const after = await portal.update(gymId, { type: "finish" });
    expect(after.live).toBeNull();
    expect(after.bookings.find((x) => x.id === b.id)!.status).toBe("completed");
    expect(after.logs[0]).toMatchObject({ clientId: "sara", entries: [{ name: "Incline dumbbell press", sets: "16 kg × 10" }] });
  });

  it("recommends once, keeps gym templates read-only and unshared logs closed", async () => {
    const { portal } = await asTrainer();
    await rejects(portal.update(gymId, { type: "recommend", clientId: "sara", templateId: "upper", mode: "replace", day: 0, message: "" }), "VALIDATION");
    const gymTemplate = (await portal.read(gymId)).templates.find((t) => !t.mine)!;
    await rejects(portal.update(gymId, { type: "template", id: gymTemplate.id, value: { name: "X", focus: "Strength", minutes: 30, exercises: gymTemplate.exercises } }), "FORBIDDEN");
    expect((await portal.update(gymId, { type: "duplicate", id: gymTemplate.id })).templates[0]).toMatchObject({ mine: true, name: `${gymTemplate.name} (copy)` });
  });
});

describe("accounts", () => {
  it("takes a new trainer from the temporary password to a finished profile", async () => {
    const d = demo();
    const signIn = (password: string) => d.services.auth.signIn({ email: firstTrainerVisit.email, password, portal: "trainer" });
    await rejects(signIn("wrong-password"), "INVALID_CREDENTIALS");
    expect((await signIn(firstTrainerVisit.temporary)).onboarding).toBe("password");
    const portal = d.services.trainer;
    await rejects(portal.update(gymId, { type: "username", username: "kavya.trains" }), "FORBIDDEN"); // password first
    await rejects(portal.update(gymId, { type: "password", password: firstTrainerVisit.temporary, confirm: firstTrainerVisit.temporary }), "VALIDATION");
    await portal.update(gymId, { type: "password", password: "a-long-new-one", confirm: "a-long-new-one" });
    await rejects(portal.update(gymId, { type: "username", username: "admin" }), "VALIDATION");
    await rejects(portal.update(gymId, { type: "username", username: "bharat.trains" }), "VALIDATION"); // taken before Bharat ever signs in
    await rejects(portal.update(gymId, { type: "username", username: "9lives" }), "VALIDATION");
    await portal.update(gymId, { type: "username", username: "Kavya.Trains" });
    await rejects(portal.update(gymId, { type: "username", username: "kavya.again" }), "FORBIDDEN"); // C-69
    const done = await portal.update(gymId, { type: "profile", value: { photo: null, bio: "I coach strength for beginners.", specialisations: ["Strength Training"], languages: ["English"], experience: "3–5 years" } });
    expect(done.profile.username).toBe("kavya.trains");
    expect((await d.services.auth.getSession())!.onboarding).toBeUndefined();
    expect(JSON.stringify(d.store.getSnapshot().data)).not.toContain("a-long-new-one");
  });

  it("signs in by username, and lets a suspended trainer look but not act", async () => {
    const d = demo();
    expect((await d.services.auth.signIn({ email: "Bharat.Trains", password: "bharat@123", portal: "trainer" })).fullName).toBe("Bharat");
    await d.services.auth.signIn({ email: "suspended.trainer@musclehub.demo", password: DEMO_PASSWORD, portal: "trainer" });
    expect((await d.services.trainer.read(gymId)).status).toBe("suspended");
    await rejects(d.services.trainer.update(gymId, { type: "read", id: null }), "FORBIDDEN");
  });
});
