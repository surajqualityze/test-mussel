import { expect, it } from "vitest";
import { demo, gymId, rejects } from "./helpers";
import { coachInput } from "@/services/contracts/coaching";
import { readOutbox } from "@/services/mock/runtime/outbox";

it("keeps the quoted PT price, enforces 24 hours and grants credits exactly once", async () => {
  const d = demo();
  await d.signIn("owner");
  const { coaching, members } = d.services;
  const [first, second] = (await members.directory(gymId)).filter((m) => m.status === "active");
  const coach = (await coaching.management(gymId)).coaches.find((c) => c.status === "active")!;
  const template = {
    category: "Strength",
    type: "Single" as const,
    coaches: [coach.id],
    sessions: 12,
    minutes: 60,
    months: 2,
    price: 1440000,
  };
  const product = await coaching.offer(gymId, template);
  const order = await coaching.request(gymId, product.id, coach.id, first.id, null);
  const old = await coaching.request(gymId, product.id, coach.id, second.id, null);
  await coaching.offer(gymId, { ...template, price: 1500000 }, product.id);
  await coaching.toggle(gymId, product.id, false);
  await d.signIn("receptionist");
  await rejects(coaching.management(gymId), "FORBIDDEN");
  await rejects(coaching.offer(gymId, template), "FORBIDDEN");
  await rejects(coaching.request(gymId, product.id, coach.id, first.id, null), "VALIDATION");
  const cash = { amount: 1440000, method: "cash" as const, reference: null };
  await rejects(coaching.pay(gymId, order.id, { ...cash, amount: 1500000 }), "VALIDATION");
  const paid = await coaching.pay(gymId, order.id, cash);
  expect(paid.paid?.expires).toBe("2027-02-03");
  await rejects(coaching.pay(gymId, order.id, cash), "VALIDATION");
  d.clock.advance(86400000);
  await d.signIn("receptionist");
  await rejects(coaching.pay(gymId, old.id, cash), "VALIDATION");
  expect((await coaching.desk(gymId)).requests).toHaveLength(0);
  await d.signIn("owner");
  const b = await coaching.management(gymId);
  expect(b.credits.filter((c) => c.purchase === order.id).map((c) => c.delta)).toEqual([12]);
  expect(b.links.filter((l) => l.memberId === first.id && !l.ended)).toHaveLength(1);
  await rejects(coaching.status(gymId, coach.id, "inactive", "No longer coaching"), "VALIDATION");
});

it("requires trainer acceptance before owner approval", async () => {
  const d = demo();
  await d.signIn("owner");
  const api = d.services.coaching;
  const coach = await api.trainer(
    gymId,
    coachInput.parse({
      fullName: "Test Trainer",
      username: "test.trainer",
      email: "trainer.test@example.com",
      offersPt: true,
      capacity: 10,
      shiftStart: "06:00",
      shiftEnd: "12:00",
    }),
  );
  await rejects(api.status(gymId, coach.id, "active", "Approved staff"), "VALIDATION");
  const invite = readOutbox(d.storage).find((i) => i.toEmail === coach.email)!;
  const auth = d.services.auth;
  await auth.acceptInvite({ token: String(invite.payload.token), password: "DemoTrainer789", confirmPassword: "DemoTrainer789" });
  await d.signIn("owner");
  await rejects(api.status(gymId, coach.id, "active", "Approved staff"), "VALIDATION");
  await auth.signIn({ email: coach.email, password: "DemoTrainer789", portal: "trainer" });
  const portal = d.services.trainer;
  const choose = (username: string) => portal.update(gymId, { type: "username", username });
  await rejects(choose("bharat.trains"), "VALIDATION");
  await rejects(choose("owner"), "VALIDATION");
  await choose("Coach.Test");
  await rejects(choose("second.choice"), "FORBIDDEN");
  // A username alone isn't enough: the owner can't approve before the profile is in.
  await d.signIn("owner");
  await rejects(api.status(gymId, coach.id, "active", "Approved staff"), "VALIDATION");
  await auth.signIn({ email: "coach.test", password: "DemoTrainer789", portal: "trainer" });
  await portal.update(gymId, { type: "profile", value: { photo: null, bio: "I coach strength for beginners.", specialisations: ["Strength Training"], languages: ["English"], experience: "3–5 years" } });
  await rejects(api.management(gymId), "FORBIDDEN");
  expect(await portal.read(gymId)).toMatchObject({ profile: { username: "coach.test" }, status: "pending_approval" });
  await d.signIn("owner");
  await api.status(gymId, coach.id, "active", "Approved staff");
  expect((await api.desk(gymId)).coaches.some((c) => c.id === coach.id)).toBe(true);
  await api.status(gymId, coach.id, "suspended", "Leave of absence");
  expect((await api.desk(gymId)).coaches.some((c) => c.id === coach.id)).toBe(false);
  await rejects(api.trainer(gymId, { ...coach, username: "coach.test", email: "other@example.com" }, coach.id), "VALIDATION");
  await api.status(gymId, coach.id, "inactive", "Left the gym");
  await api.status(gymId, coach.id, "active", "Came back");
  // A blocked or closed account can still sign in, only to read its own state.
  expect((await auth.signIn({ email: coach.email, password: "DemoTrainer789", portal: "trainer" })).staffRoles).toEqual(["trainer"]);
  // Resetting replaces the password the trainer chose, and the old one stops working.
  await auth.requestReset({ email: coach.email });
  const link = readOutbox(d.storage).filter((e) => e.template === "password_reset").at(-1)!;
  await auth.resetPassword({ token: String(link.payload.token), password: "DemoTrainer790", confirmPassword: "DemoTrainer790" });
  await rejects(auth.signIn({ email: coach.email, password: "DemoTrainer789", portal: "trainer" }), "INVALID_CREDENTIALS");
  expect((await auth.signIn({ email: coach.email, password: "DemoTrainer790", portal: "trainer" })).staffRoles).toEqual(["trainer"]);
}, 30000);

it("keeps one working trainer link: 24 hours, replaced, corrected, revoked, used", async () => {
  const d = demo();
  await d.signIn("owner");
  const { coaching: api, auth, activity } = d.services;
  const input = coachInput.parse({ fullName: "Link Trainer", username: "link.trainer", email: "link@example.com", offersPt: false, capacity: 5, shiftStart: "06:00", shiftEnd: "12:00" });
  const coach = await api.trainer(gymId, input);
  const tokens = () => readOutbox(d.storage).filter((e) => e.template === "trainer_invite").map((e) => String(e.payload.token));
  const state = async (i: number) => (await auth.inspectInvite({ token: tokens()[i]! })).status;
  const accept = (i: number) => auth.acceptInvite({ token: tokens()[i]!, password: "DemoTrainer789", confirmPassword: "DemoTrainer789" });
  expect(JSON.stringify(coach)).not.toContain(tokens()[0]);
  d.clock.advance(86400000 - 1);
  expect(await state(0)).toBe("valid");
  d.clock.advance(1);
  expect(await state(0)).toBe("expired");
  await rejects(accept(0), "INVITE_EXPIRED");
  await d.signIn("owner");
  await api.resendInvite(gymId, coach.id);
  expect([await state(0), await state(1)]).toEqual(["replaced", "valid"]);
  await api.trainer(gymId, { ...input, email: "right@example.com" }, coach.id);
  expect([await state(1), await state(2)]).toEqual(["replaced", "valid"]);
  expect(readOutbox(d.storage).at(-1)?.toEmail).toBe("right@example.com");
  await api.revokeInvite(gymId, coach.id, "Wrong person");
  expect(await state(2)).toBe("revoked");
  expect(await auth.inspectInvite({ token: tokens()[2]! })).toEqual({ status: "revoked" });
  await rejects(accept(2), "INVITE_EXPIRED");
  await api.resendInvite(gymId, coach.id);
  await d.signIn("receptionist");
  await rejects(api.resendInvite(gymId, coach.id), "FORBIDDEN");
  await accept(3);
  expect(await state(3)).toBe("used");
  await rejects(accept(3), "INVITE_EXPIRED");
  expect((await auth.inspectInvite({ token: "nothing" })).status).toBe("invalid");
  await d.signIn("owner");
  await rejects(api.resendInvite(gymId, coach.id), "VALIDATION");
  const audit = JSON.stringify(await activity.history(gymId));
  for (const action of ["invited", "invite resent", "email corrected", "invite revoked", "invite accepted"]) expect(audit).toContain("Trainer " + action);
  for (const token of tokens()) expect(audit).not.toContain(token);
}, 30000);
