import { it, expect } from "vitest";
import { demo, gymId, key, rejects } from "./helpers";
import type { IsoDate } from "@/types/primitives";

it("changes a plan once without touching existing balances and blocks a queued renewal", async () => {
  const d = demo();
  await d.signIn("owner");
  const { members, memberships, payments, plans } = d.services;
  const row = await members.register(gymId, {
    fullName: "Term Test",
    email: "terms@example.com",
    emergencyContact: {},
    password: "CreateHere923",
  });
  const options = (await plans.list(gymId)).filter((p) => p.isActive && p.price);
  const terms = { memberId: row.id, planId: options[0].id, discount: null, initialPayment: null };
  const today = "2026-12-04" as IsoDate;
  const { membership } = await memberships.sell(gymId, { ...terms, startDate: today, idempotencyKey: key() });
  const original = await payments.memberPayments(gymId, row.id);
  const input = {
    membershipId: membership.id,
    planId: options[1].id,
    endOn: today,
    expectedEnd: membership.effectiveEndDate,
    discount: null,
  };
  await rejects(memberships.previewChange(gymId, { ...input, planId: membership.planId }), "VALIDATION");
  await d.signIn("receptionist");
  await rejects(memberships.previewChange(gymId, input), "FORBIDDEN");
  await d.signIn("owner");
  const preview = await memberships.previewChange(gymId, input);
  const confirm = { ...input, expectedPrice: preview.finalPrice, reason: "Different duration" };
  const queued = await memberships.renew(gymId, { ...terms, startDate: null, idempotencyKey: key() });
  await rejects(memberships.changePlan(gymId, confirm), "VALIDATION");
  await memberships.cancel(gymId, { membershipId: queued.membership.id, reason: "Changing plan" });
  const changed = await memberships.changePlan(gymId, confirm);
  expect(changed.membership).toMatchObject({ startDate: "2026-12-05", changedFromId: membership.id, renewedFromId: null });
  await rejects(memberships.changePlan(gymId, confirm), "VALIDATION");
  const history = await memberships.listForMember(gymId, row.id);
  expect(history.find((m) => m.id === membership.id)).toMatchObject({
    effectiveEndDate: today,
    adjustments: [{ kind: "plan_change" }],
  });
  const ledger = await payments.memberPayments(gymId, row.id);
  expect(ledger.payments).toEqual([]);
  expect(ledger.balances.find((b) => b.membershipId === membership.id)).toEqual(original.balances[0]);
});
