import { describe, expect, it } from "vitest";
import { fitnessProgress, targetMet, termUsed, tonnes, weeklyBars, weekSummary, workoutMinutes, workoutVolume } from "@/features/member/home-stats";
import type { MembershipView, MemberValidity } from "@/types/domain/memberships";
import type { WorkoutSession } from "@/types/domain/workouts";
import type { IsoDate } from "@/types/primitives";

const d = (s: string) => s as IsoDate;
const TODAY = d("2026-12-08"); // Tuesday; the ISO week starts Mon 7 Dec

function set(weightKg: number | null, reps: number | null, isWarmup = false) {
  return { weightKg, reps, isWarmup, completedAt: "2026-12-01T10:00:00.000Z" };
}
function workout(gymDate: string, minutes: number, sets: ReturnType<typeof set>[] = [], status: WorkoutSession["status"] = "completed"): WorkoutSession {
  const startedAt = `${gymDate}T10:00:00.000Z`;
  return {
    gymDate: d(gymDate),
    startedAt,
    completedAt: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
    status,
    templateId: null,
    exercises: [{ exerciseId: "bench", sets }],
  } as unknown as WorkoutSession;
}

describe("member home stats (F5)", () => {
  it("measures a workout's length and the weight lifted, without warm-ups", () => {
    const w = workout("2026-12-07", 48, [set(20, 10), set(10, 10, true), set(null, 12)]);
    expect(workoutMinutes(w)).toBe(48);
    expect(workoutVolume(w)).toBe(200);
  });

  it("summarises this week: count against the target, the days trained, minutes and the latest", () => {
    const s = weekSummary([workout("2026-12-07", 48), workout("2026-12-04", 60), workout("2026-12-08", 30, [], "abandoned")], TODAY, 3);
    expect(s.count).toBe(1);
    expect(s.target).toBe(3);
    expect(s.minutes).toBe(48);
    expect(s.last?.gymDate).toBe("2026-12-07");
    expect(s.days.map((x) => x.done)).toEqual([true, false, false, false, false, false, false]);
    expect(s.days[1]).toMatchObject({ isToday: true, isFuture: false });
    expect(s.days[2]!.isFuture).toBe(true);
  });

  it("counts workouts per week for 8 weeks and how many full weeks met the target", () => {
    const bars = weeklyBars([workout("2026-12-07", 40), workout("2026-11-30", 40), workout("2026-12-02", 40), workout("2026-12-03", 40), workout("2026-10-12", 40)], TODAY);
    expect(bars).toHaveLength(8);
    expect(bars[0]!.weekStart).toBe("2026-10-19");
    expect(bars.at(-1)).toMatchObject({ weekStart: "2026-12-07", count: 1, isCurrent: true });
    expect(bars.at(-2)!.count).toBe(3);
    expect(targetMet(bars, 3)).toEqual({ met: 1, of: 7 });
  });

  it("compares the last 4 weeks with the 4 before and finds the heaviest working set", () => {
    const p = fitnessProgress([workout("2026-12-07", 50, [set(22.5, 10), set(30, 5, true)]), workout("2026-11-20", 40, [set(20, 10)]), workout("2026-10-20", 45, [set(20, 10)])], TODAY);
    expect(p.avgMinutes).toBe(45);
    expect(p.avgDelta).toBe(0);
    expect(p.volumeKg).toBe(425);
    expect(p.volumeDeltaPct).toBe(113);
    expect(p.volumeByWeek).toEqual([200, 0, 0, 225]);
    expect(p.minutesByWeek).toEqual([40, 0, 0, 50]);
    expect(p.best).toEqual({ weightKg: 22.5, reps: 10, exerciseId: "bench", date: "2026-12-07" });
    expect(tonnes(26_400)).toBe("26.4");
  });

  it("is empty, not invented, with no workouts", () => {
    expect(fitnessProgress([], TODAY)).toEqual({ avgMinutes: null, avgDelta: null, volumeKg: 0, volumeDeltaPct: null, volumeByWeek: [0, 0, 0, 0], minutesByWeek: [0, 0, 0, 0], best: null });
    expect(weekSummary([], TODAY, 3)).toMatchObject({ count: 0, minutes: 0, last: null });
  });

  it("measures how much of the current term has passed", () => {
    const v = { status: "active", membershipId: "m1", effectiveEndDate: d("2026-12-31") } as MemberValidity;
    const terms = [{ id: "m1", startDate: d("2026-12-01") }] as MembershipView[];
    expect(termUsed(v, terms, TODAY)).toBeCloseTo(7 / 31);
    expect(termUsed({ ...v, status: "expired" } as MemberValidity, terms, TODAY)).toBeNull();
    expect(termUsed(v, [], TODAY)).toBeNull();
  });
});
