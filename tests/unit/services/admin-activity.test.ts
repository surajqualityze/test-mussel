import { it, expect } from "vitest";
import { demo, gymId, rejects } from "./helpers";

it("keeps audit and owner notices off the desk and exposes no credential material", async () => {
  const d = demo();
  const { activity, members } = d.services;
  await d.signIn("receptionist");
  await rejects(activity.history(gymId), "FORBIDDEN");
  await rejects(activity.recordExport(gymId, "Memberships"), "FORBIDDEN");
  await rejects(activity.checked(gymId), "FORBIDDEN");
  await rejects(activity.reconcile(gymId, []), "FORBIDDEN");
  await rejects(activity.notices(gymId), "FORBIDDEN");
  await rejects(activity.read(gymId, []), "FORBIDDEN");
  const password = "InitialTest564";
  await members.register(gymId, {
    fullName: "Audit example",
    email: "audit.example@example.com",
    password,
    emergencyContact: {},
  });
  await d.signIn("owner");
  await activity.recordExport(gymId, "Attendance");
  const history = await activity.history(gymId);
  expect(history.some((e) => e.action === "CSV export" && e.record === "Attendance")).toBe(true);
  expect(history.some((e) => e.record === "Audit example" && e.action === "issued")).toBe(true);
  expect(JSON.stringify(history)).not.toContain(password);
  expect(JSON.stringify(history)).not.toMatch(/"digest"|"salt"|mh1_/);
  const notices = await activity.notices(gymId);
  await activity.read(
    gymId,
    notices.map((n) => n.key),
  );
  expect((await activity.notices(gymId)).every((n) => n.read)).toBe(true);
});
