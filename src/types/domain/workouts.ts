// Workout library, templates, plans and logging (DATABASE-SCHEMA §8, WORKOUT-LIBRARY,
// WORKOUT-TRACKING). Contract-only in F2; the member-facing demo service came with F4.2.2a (C-65).

import type { Difficulty, Equipment, ExerciseMechanics, PrKind, TrackingType, WorkoutStatus } from "@/types/enums";
import type {
  ClientId,
  ExerciseId,
  ExerciseLogId,
  GymId,
  IsoDate,
  IsoInstant,
  MemberId,
  PersonalRecordId,
  SetLogId,
  TemplateExerciseId,
  UserId,
  WorkoutCategoryId,
  WorkoutPlanDayId,
  WorkoutPlanId,
  WorkoutSessionId,
  WorkoutTemplateId,
} from "@/types/primitives";

export interface WorkoutCategory {
  id: WorkoutCategoryId;
  /** Null = global library. */
  gymId: GymId | null;
  slug: string;
  name: string;
  description: string | null;
  imagePath: string | null;
  sortOrder: number;
}

export interface Exercise {
  id: ExerciseId;
  gymId: GymId | null;
  slug: string;
  name: string;
  categoryId: WorkoutCategoryId;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: Equipment[];
  difficulty: Difficulty;
  mechanics: ExerciseMechanics;
  imagePath: string | null;
  /** https only (YouTube, Vimeo or storage). */
  videoUrl: string | null;
  instructions: string[];
  defaultSets: number | null;
  defaultRepsMin: number | null;
  defaultRepsMax: number | null;
  defaultRestSeconds: number | null;
  breathing: string | null;
  commonMistakes: string[];
  safetyNotes: string[];
  trackingType: TrackingType;
  isPublished: boolean;
}

export interface ExerciseVariation {
  exerciseId: ExerciseId;
  variationId: ExerciseId;
  note: string | null;
}

export interface TemplateExercise {
  id: TemplateExerciseId;
  exerciseId: ExerciseId;
  position: number;
  targetSets: number;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetWeightKg: number | null;
  targetSeconds: number | null;
  restSeconds: number | null;
  notes: string | null;
}

export interface WorkoutTemplate {
  id: WorkoutTemplateId;
  gymId: GymId;
  name: string;
  description: string | null;
  goal: string | null;
  estMinutes: number | null;
  createdBy: UserId | null;
  /** Set for a member's personal template. */
  ownerMemberId: MemberId | null;
  /** Staff-published library template. */
  isLibrary: boolean;
  archivedAt: IsoInstant | null;
  exercises: TemplateExercise[];
}

export interface WorkoutPlanDay {
  id: WorkoutPlanDayId;
  /** Rotation order. */
  dayIndex: number;
  /** Fixed-weekday schedules, ISO 1–7. */
  weekday: number | null;
  label: string;
  templateId: WorkoutTemplateId;
}

export interface MemberWorkoutPlan {
  id: WorkoutPlanId;
  gymId: GymId;
  memberId: MemberId;
  name: string;
  assignedBy: UserId;
  startsOn: IsoDate;
  endsOn: IsoDate | null;
  isActive: boolean;
  days: WorkoutPlanDay[];
}

export interface SetLog {
  id: SetLogId;
  clientId: ClientId;
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceM: number | null;
  rpe: number | null;
  isWarmup: boolean;
  completedAt: IsoInstant | null;
}

export interface SessionTarget { count: number; reps: number; weight: number; rest: number }

export interface ExerciseLog {
  target?: SessionTarget;
  removed?: boolean;
  id: ExerciseLogId;
  clientId: ClientId;
  exerciseId: ExerciseId;
  position: number;
  notes: string | null;
  sets: SetLog[];
}

export interface WorkoutSession {
  id: WorkoutSessionId;
  clientId: ClientId;
  gymId: GymId;
  memberId: MemberId;
  templateId: WorkoutTemplateId | null;
  planDayId: WorkoutPlanDayId | null;
  gymDate: IsoDate;
  startedAt: IsoInstant;
  completedAt: IsoInstant | null;
  status: WorkoutStatus;
  notes: string | null;
  exercises: ExerciseLog[];
}

/** Maintained on set completion; warm-up sets never count (A-23). */
export interface PersonalRecord {
  id: PersonalRecordId;
  memberId: MemberId;
  exerciseId: ExerciseId;
  kind: PrKind;
  value: number;
  reps: number | null;
  setLogId: SetLogId;
  achievedAt: IsoInstant;
  supersededAt: IsoInstant | null;
}
