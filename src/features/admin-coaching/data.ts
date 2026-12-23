"use client";

import type { MemberId, UserId } from "@/types/primitives";
import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { CoachingService } from "@/services/contracts/coaching";

export function useManagement({ session: { gymId, userId } }: Gate) {
  return useQuery("coaching:" + gymId + userId, async () => (await services()).coaching.management(gymId));
}
export function useSubmission({ session: { gymId, userId } }: Gate, trainer: UserId | undefined) {
  return useQuery(trainer ? "coaching-submission:" + gymId + userId + trainer : null, async () => (await services()).coaching.submission(gymId, trainer!));
}
export function usePtDesk({ session: { gymId, userId } }: Gate, minute: string) {
  return useQuery("pt-desk:" + gymId + userId + minute, async () => (await services()).coaching.desk(gymId));
}
export function usePackages({ session: { gymId, userId } }: Gate, member: MemberId) {
  return useQuery("pt-packages:" + gymId + userId + member, async () => (await services()).coaching.packages(gymId, member));
}
export function coachingAction<T>(run: (api: CoachingService) => Promise<T>) {
  return toActionResult(async () => run((await services()).coaching), "mock");
}
