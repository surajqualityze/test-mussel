import { it, expect } from "vitest";
import { demo, gymId, rejects } from "./helpers";
import { createLeadSchema } from "@/services/contracts/leads";

it("converts a lead exactly once and protects the gym-wide ledger at reception", async () => {
  const d = demo();
  await d.signIn("receptionist");
  const { leads, members, payments } = d.services;
  const lead = await leads.create(
    gymId,
    createLeadSchema.parse({
      type: "enquiry",
      source: "walk_in",
      fullName: "Desk Lead",
      phone: "9876543223",
    }),
  );
  const input = {
    leadId: lead.id,
    fullName: lead.fullName,
    phone: lead.phone,
    email: "desk-lead@example.com",
    password: "MockPassword946",
    emergencyContact: {},
  };
  const account = await members.register(gymId, input);
  expect(await leads.detail(gymId, lead.id)).toMatchObject({ status: "converted", convertedMemberId: account.id });
  await rejects(members.register(gymId, { ...input, email: "again@example.com" }), "VALIDATION");
  await rejects(payments.history(gymId), "FORBIDDEN");
  await d.signIn("owner");
  expect(await payments.history(gymId)).toEqual(expect.any(Array));
});
