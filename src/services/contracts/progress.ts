// ProgressService (body metrics, goals, streaks, achievements; FITNESS-PROGRESS,
// STREAKS-AND-ACHIEVEMENTS). CONTRACT ONLY in F2: no demo implementation until F9 (C-49).

import { z } from "zod";
import type { Achievement, BodyMetric, BodyMetricType, MemberAchievement, MemberGoals, Streaks } from "@/types/domain/progress";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import { bodyMetricTypeIdSchema, isoDateSchema, memberIdSchema, optionalTextSchema } from "./common";

/** FITNESS-PROGRESS §8 ranges, keyed by metric unit. */
export const BODY_METRIC_RANGES = { kg: [20, 350], "%": [2, 70], cm: [10, 250] } as const;

export const recordBodyMetricSchema = z.object({
  memberId: memberIdSchema,
  metricTypeId: bodyMetricTypeIdSchema,
  value: z.number().positive(),
  measuredOn: isoDateSchema,
  note: optionalTextSchema(300, "Note"),
});
export type RecordBodyMetricInput = z.output<typeof recordBodyMetricSchema>;

/** The range check needs the metric type's unit; the date rule needs today and joinedOn − 365. */
export function bodyMetricProblem(
  input: { value: number; measuredOn: IsoDate },
  unit: keyof typeof BODY_METRIC_RANGES,
  ctx: { today: IsoDate; earliest: IsoDate },
): { path: "value" | "measuredOn"; message: string } | null {
  const [min, max] = BODY_METRIC_RANGES[unit];
  if (input.value < min || input.value > max) return { path: "value", message: `Enter a value from ${min} to ${max} ${unit}.` };
  if (input.measuredOn > ctx.today) return { path: "measuredOn", message: "The date can't be in the future." };
  if (input.measuredOn < ctx.earliest) return { path: "measuredOn", message: "The date is too far back." };
  return null;
}

export const setWeeklyGoalSchema = z.object({ weeklyWorkoutGoal: z.number().int().min(1).max(7) });
export type SetWeeklyGoalInput = z.output<typeof setWeeklyGoalSchema>;

export interface ProgressService {
  metricTypes(gymId: GymId): Promise<BodyMetricType[]>;
  bodyMetrics(gymId: GymId, memberId: MemberId): Promise<BodyMetric[]>;
  /** One value per type per day: re-entry replaces it. */
  recordBodyMetric(gymId: GymId, input: RecordBodyMetricInput): Promise<BodyMetric>;
  goals(gymId: GymId, memberId: MemberId): Promise<MemberGoals>;
  setWeeklyGoal(gymId: GymId, input: SetWeeklyGoalInput): Promise<MemberGoals>;
  /** `member_streaks`, computed (SA-3). */
  memberStreaks(gymId: GymId, memberId: MemberId): Promise<Streaks>;
  achievements(): Promise<Achievement[]>;
  acknowledgeAchievement(gymId: GymId, memberId: MemberId, id: MemberAchievement["id"]): Promise<void>;
  memberAchievements(gymId: GymId, memberId: MemberId): Promise<MemberAchievement[]>;
}
