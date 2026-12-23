import { expect, it } from "vitest";
import { demo, gymId } from "./helpers";

it("rejects static, wrong-kind, replayed and expired passes and separates shifts from member attendance", async () => {
  const d = demo();
  await d.signIn("receptionist");
  const {
    attendance: { desk },
    members,
  } = d.services;
  const trainer = (await desk.trainers(gymId))[0];
  const member = (await members.directory(gymId)).find((m) => m.validity.status === "active")!;
  const start = d.store.getSnapshot().data.dailyCredits.length;
  const scan = await desk.issue(gymId, "trainer", trainer.id);
  expect((await desk.confirm(gymId, "member", scan.code, false)).status).toBe("wrong_kind");
  expect((await desk.confirm(gymId, "trainer", scan.code, false)).status).toBe("shift_started");
  expect((await desk.confirm(gymId, "trainer", scan.code, false)).status).toBe("replayed");
  const exit = await desk.issue(gymId, "trainer", trainer.id);
  expect(exit.person.inside).toBe(true);
  d.clock.advance(30000);
  expect((await desk.confirm(gymId, "trainer", exit.code, true)).status).toBe("expired");
  const fresh = await desk.issue(gymId, "trainer", trainer.id);
  expect((await desk.confirm(gymId, "trainer", fresh.code, true)).status).toBe("shift_ended");
  expect(d.store.getSnapshot().data.dailyCredits.length).toBe(start);
  expect((await desk.confirm(gymId, "member", "mh1_" + "a".repeat(43), false)).status).toBe("invalid");
  const pass = await desk.issue(gymId, "member", member.id);
  expect((await desk.confirm(gymId, "member", pass.code, pass.person.inside)).status).toBe(
    pass.person.inside ? "checked_out" : "visit",
  );
  expect((await desk.confirm(gymId, "member", pass.code, pass.person.inside)).status).toBe("replayed");
});
