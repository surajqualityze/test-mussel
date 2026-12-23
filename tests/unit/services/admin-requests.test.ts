import { expect, it } from "vitest";
import { demo, gymId, rejects } from "./helpers";

it("reviews transfer requests once without silently moving membership or changing prices", async () => {
  const d = demo();
  const { memberships, memberAccount } = d.services;
  await d.signIn("memberA");
  const original = await memberships.myMemberships(gymId);
  const active = original.find((m) => m.status === "active")!;
  const request = { id: active.id, kind: "transfer" as const, recipient: "MH-09876", reason: "Relocation" };
  await memberAccount.request(gymId, request, false);
  await rejects(memberships.requests(gymId), "FORBIDDEN");
  await d.signIn("receptionist");
  const item = (await memberships.requests(gymId)).find((x) => x.request.id === active.id)!;
  const input = { ...item, approve: true, reason: "Visit reception with identification", overrideLimits: false };
  await rejects(memberships.review(gymId, { ...input, overrideLimits: true }), "FORBIDDEN");
  await memberships.review(gymId, input);
  await rejects(memberships.review(gymId, input), "VALIDATION");
  await d.signIn("memberA");
  expect(await memberships.myMemberships(gymId)).toEqual(original);
  expect(await memberAccount.requests(gymId)).toEqual([]);
});
