import { it, expect } from "vitest";
import { demo, gymId, rejects } from "./helpers";
import { readOutbox } from "@/services/mock/runtime/outbox";

it("only accepts the latest staff invitation and checks access at each sign-in", async () => {
  const d = demo();
  const { staff, auth } = d.services;
  const person = { fullName: "Reception Test", email: "staff-invite@example.com" };
  const password = "ExampleReception343";
  await d.signIn("receptionist");
  await rejects(staff.invite(gymId, person), "FORBIDDEN");
  await d.signIn("owner");
  await staff.invite(gymId, person);
  await staff.invite(gymId, person);
  const invites = readOutbox(d.storage).filter((e) => e.toEmail === person.email);
  const accept = (index: number) =>
    auth.acceptInvite({ token: String(invites[index].payload.token), password, confirmPassword: password });
  await rejects(accept(0), "INVITE_EXPIRED");
  const desk = await accept(1);
  expect(desk.staffRoles).toEqual(["receptionist"]);
  await rejects(staff.directory(gymId), "FORBIDDEN");
  await d.signIn("owner");
  await staff.setReceptionAccess(gymId, desk.userId, false, "Staff departure");
  await rejects(auth.signIn({ email: person.email, password, portal: "admin" }), "INVALID_CREDENTIALS");
  await d.signIn("owner");
  await staff.setReceptionAccess(gymId, desk.userId, true, "Staff returned");
  expect((await auth.signIn({ email: person.email, password, portal: "admin" })).userId).toEqual(desk.userId);
}, 30000);
