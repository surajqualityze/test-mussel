import { describe, expect, it } from "vitest";
import { dayHours } from "@/services/mock/rules/attendance";
import { gymStreak } from "@/services/mock/rules/streaks";
import type { IsoDate, MemberId } from "@/types/primitives";
import { demo, gymId, key, rejects } from "./helpers";

// C-62: the demo `progress.memberStreaks`, the one Progress read the member app's Home needs.

async function meera() {
  const d = demo();
  await d.signIn("memberA");
  const memberId = (await d.services.auth.getSession())!.memberId as MemberId;
  return { d, memberId };
}

describe("progress.memberStreaks (demo, C-62)", () => {
  it("gives a member their gym streak by the SA-1 rule over their credits and the gym's hours", async () => {
    const { d, memberId } = await meera();
    const streaks = await d.services.progress.memberStreaks(gymId, memberId);
    const data = d.store.getSnapshot().data;
    const expected = gymStreak({
      creditDates: data.dailyCredits.filter((c) => c.memberId === memberId).map((c) => c.gymDate),
      today: "2026-12-04" as IsoDate,
      isClosed: (date) => dayHours(date, data.hours, data.overrides).isClosed,
    });
    expect(streaks.gym).toEqual({ current: expected.current, longest: expected.longest });
    expect(streaks.gym.longest).toBeGreaterThanOrEqual(streaks.gym.current);
  });

  it("reports no workout streak and the default weekly goal, since the demo has no workouts (A-10)", async () => {
    const { d, memberId } = await meera();
    const streaks = await d.services.progress.memberStreaks(gymId, memberId);
    expect(streaks.workout).toEqual({ current: 0, longest: 0 });
    expect(streaks.weeklyGoal).toEqual({ target: 3, completedThisWeek: 0 });
  });

  it("follows attendance: a check-in today counts at once, because streaks are computed (SA-3)", async () => {
    const d = demo();
    await d.signIn("memberA");
    const memberId = (await d.services.auth.getSession())!.memberId as MemberId;
    const before = await d.services.progress.memberStreaks(gymId, memberId);
    const visitedToday = d.store.getSnapshot().data.dailyCredits.some((c) => c.memberId === memberId && c.gymDate === "2026-12-04");
    await d.signIn("receptionist");
    const outcome = await d.services.attendance.checkIn(gymId, { memberId, requestId: key() } as never);
    await d.signIn("memberA");
    const after = await d.services.progress.memberStreaks(gymId, memberId);
    if (visitedToday || outcome.result !== "checked_in") expect(after.gym.current).toBe(before.gym.current);
    else expect(after.gym.current).toBe(before.gym.current + 1);
  });

  it("refuses another member's streaks to a member, and allows staff who can view members", async () => {
    const { d, memberId } = await meera();
    const other = d.store.getSnapshot().data.members.find((m) => m.id !== memberId)!.id as MemberId;
    await rejects(d.services.progress.memberStreaks(gymId, other), "FORBIDDEN");
    await d.signIn("receptionist");
    await expect(d.services.progress.memberStreaks(gymId, memberId)).resolves.toHaveProperty("gym");
  });

  it("needs a sign-in", async () => {
    const d = demo();
    const memberId = d.store.getSnapshot().data.members[0]!.id as MemberId;
    await rejects(d.services.progress.memberStreaks(gymId, memberId), "UNAUTHENTICATED");
  });
});
