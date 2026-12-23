"use client";

// The Trainer Portal's data layer (FRONTEND-DATA-STRATEGY §3): the only route from trainer screens
// to TrainerService. Phase 1B swaps the implementation behind these; screens don't change.

import { services, useGymClock, useQuery, type Query } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import { hasLapsed } from "@/lib/trainer/rules";
import type { TrainerAction, TrainerView } from "@/services/contracts/trainer";
import type { Session } from "@/types/domain/identity";
import type { GymId } from "@/types/primitives";

/** The signed-in trainer's portal, kept per user so a change of account never shows the last one's data. "Now" follows the clock, so "in 8 min" and lapsed requests stay right between reads. */
export function useTrainerQuery({ gymId: gym, userId }: Pick<Session, "gymId" | "userId">): Query<TrainerView> {
  const query = useQuery(`trainer:${gym}:${userId}`, async () => (await services()).trainer.read(gym));
  const clock = useGymClock();
  if (query.status !== "ready" || !clock) return query;
  const { now } = clock;
  return { status: "ready", data: { ...query.data, now, bookings: query.data.bookings.map((b) => (hasLapsed(b, now) ? { ...b, status: "expired" } : b)) } };
}

export const updateTrainer = (gym: GymId, action: TrainerAction) => toActionResult(async () => (await services()).trainer.update(gym, action), "mock");
export const usernameFree = async (gym: GymId, username: string) => (await services()).trainer.usernameFree(gym, username);
