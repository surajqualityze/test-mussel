// Body metrics, goals, streaks and achievements (DATABASE-SCHEMA §9, FITNESS-PROGRESS,
// STREAKS-AND-ACHIEVEMENTS). Contract-only in F2: demo services arrive with F9.

import type { BodyMetricUnit } from "@/types/enums";
import type { BodyMetricId, BodyMetricTypeId, GymId, IsoDate, IsoInstant, MemberAchievementId, MemberId, UserId } from "@/types/primitives";

export interface BodyMetricType {
  id: BodyMetricTypeId;
  /** Null = global type (weight, body_fat, chest, …). */
  gymId: GymId | null;
  key: string;
  label: string;
  unit: BodyMetricUnit;
  sortOrder: number;
  isActive: boolean;
}

/** One value per type per day; re-entry replaces it (audited). */
export interface BodyMetric {
  id: BodyMetricId;
  memberId: MemberId;
  metricTypeId: BodyMetricTypeId;
  value: number;
  measuredOn: IsoDate;
  recordedBy: UserId;
  note: string | null;
  createdAt: IsoInstant;
}

export interface MemberGoals {
  memberId: MemberId;
  /** A-10: 1–7, default 3. */
  weeklyWorkoutGoal: number;
  targetWeightKg: number | null;
  goalText: string | null;
  updatedAt: IsoInstant;
}

export interface Achievement {
  key: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  criteria: Record<string, unknown>;
  sortOrder: number;
}

export interface MemberAchievement {
  id: MemberAchievementId;
  memberId: MemberId;
  achievementKey: string;
  acknowledged?: boolean;
  earnedAt: IsoInstant;
  context: Record<string, unknown> | null;
}

/** `member_streaks`: computed from credits and completed workouts, never stored (SA-3). */
export interface Streaks {
  /** SA-1: consecutive open gym days with a credit; closed days are skipped. */
  gym: { current: number; longest: number };
  /** SA-2: consecutive ISO weeks meeting the weekly goal in effect that week. */
  workout: { current: number; longest: number };
  weeklyGoal: { target: number; completedThisWeek: number };
}
