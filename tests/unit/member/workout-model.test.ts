import { describe, expect, it } from "vitest";
import { durationLabel, equipmentLabel, isWeekdaySchedule, muscleLabel, restLabel, targetLabel, todayPlanDay, totalSets } from "@/features/workout/model";
import type { WorkoutPlanDay, WorkoutSession } from "@/types/domain/workouts";
import type { IsoDate, IsoInstant, WorkoutPlanDayId, WorkoutTemplateId } from "@/types/primitives";

// F4.2.2b: which plan day is "today" (WT-7) and the labels the workout screens show.

const day = (n: number, weekday: number | null = null): WorkoutPlanDay => ({
  id: `p0000000-0000-4000-8000-00000000000${n}` as WorkoutPlanDayId,
  dayIndex: n,
  weekday,
  label: `Day ${n}`,
  templateId: `d0000000-0000-4000-8000-00000000000${n}` as WorkoutTemplateId,
});
const [A, B, C] = [day(1), day(2), day(3)];
const rotation = { days: [B, A, C] }; // out of order on purpose: rotation follows dayIndex
const ended = (planDay: WorkoutPlanDay | null, status: WorkoutSession["status"], startedAt: string) => ({
  planDayId: planDay?.id ?? null,
  status,
  startedAt: startedAt as IsoInstant,
});
const TODAY = "2026-12-07" as IsoDate; // a Monday

describe("today's plan day (WT-7)", () => {
  it("starts a rotation at its first day when nothing is completed", () => {
    expect(todayPlanDay(rotation, [], TODAY)).toEqual({ kind: "day", day: A, schedule: "rotation" });
  });

  it("is the day after the last completed plan day, wrapping after the last", () => {
    expect(todayPlanDay(rotation, [ended(A, "completed", "2026-12-05T05:00:00Z")], TODAY)).toMatchObject({ day: B });
    expect(todayPlanDay(rotation, [ended(A, "completed", "2026-12-04T05:00:00Z"), ended(B, "completed", "2026-12-05T05:00:00Z")], TODAY)).toMatchObject({ day: C });
    expect(todayPlanDay(rotation, [ended(C, "completed", "2026-12-06T05:00:00Z"), ended(B, "completed", "2026-12-05T05:00:00Z")], TODAY)).toMatchObject({ day: A });
  });

  it("ignores abandoned workouts, free workouts and other plans' days", () => {
    const other = { ...day(9), id: "p0000000-0000-4000-8000-000000000099" as WorkoutPlanDayId };
    const history = [ended(A, "completed", "2026-12-01T05:00:00Z"), ended(B, "abandoned", "2026-12-05T05:00:00Z"), ended(null, "completed", "2026-12-06T05:00:00Z"), ended(other, "completed", "2026-12-06T06:00:00Z")];
    expect(todayPlanDay(rotation, history, TODAY)).toMatchObject({ day: B });
  });

  it("uses today's weekday when every day has one, else a rest day", () => {
    const weekly = { days: [day(1, 1), day(2, 4)] };
    expect(isWeekdaySchedule(weekly)).toBe(true);
    expect(todayPlanDay(weekly, [], TODAY)).toMatchObject({ kind: "day", day: { weekday: 1 }, schedule: "weekday" });
    expect(todayPlanDay(weekly, [], "2026-12-08" as IsoDate)).toEqual({ kind: "rest" });
    expect(todayPlanDay(weekly, [], "2026-12-10" as IsoDate)).toMatchObject({ day: { weekday: 4 } });
  });

  it("rotates when only some days have a weekday, and has nothing for a plan without days", () => {
    expect(isWeekdaySchedule({ days: [day(1, 1), day(2)] })).toBe(false);
    expect(todayPlanDay({ days: [] }, [], TODAY)).toBeNull();
  });
});

describe("target and rest labels", () => {
  const t = (targetSets: number, targetRepsMin: number | null, targetRepsMax: number | null, targetSeconds: number | null = null) => ({ targetSets, targetRepsMin, targetRepsMax, targetSeconds });
  it.each([
    [t(3, 8, 12), "3 × 8–12"],
    [t(3, 10, 10), "3 × 10"],
    [t(3, 8, null), "3 × 8+"],
    [t(3, null, 12), "3 × up to 12"],
    [t(3, null, null, 30), "3 × 30 s"],
    [t(2, null, null, 150), "2 × 2 min 30 s"],
    [t(3, null, null), "3 sets"],
    [t(1, null, null), "1 set"],
  ])("%o → %s", (target, label) => expect(targetLabel(target)).toBe(label));

  it("shows rest in seconds below two minutes, then minutes", () => {
    expect(restLabel(45)).toBe("Rest 45 s");
    expect(restLabel(90)).toBe("Rest 90 s");
    expect(restLabel(120)).toBe("Rest 2 min");
    expect(restLabel(null)).toBeNull();
    expect(durationLabel(119)).toBe("119 s");
  });

  it("adds up the planned sets", () => {
    expect(totalSets([{ targetSets: 3 }, { targetSets: 4 }])).toBe(7);
  });
});

describe("muscle and equipment words", () => {
  it("names the controlled muscles, and keeps unknown ones readable", () => {
    expect(muscleLabel("chest_mid")).toBe("Mid chest");
    expect(muscleLabel("hip_flexors")).toBe("Hip flexors");
    expect(muscleLabel("serratus_anterior")).toBe("Serratus anterior");
    expect(equipmentLabel("pull_up_bar")).toBe("Pull-up bar");
  });
});
