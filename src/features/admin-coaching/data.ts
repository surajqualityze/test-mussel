"use client";

import type { MemberId } from "@/types/primitives";
import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { CoachingService } from "@/services/contracts/coaching";

export function useManagement({ session: { gymId, userId } }: Gate) {
  return useQuery("coaching:" + gymId + userId, async () => (await services()).coaching.management(gymId));
}
/** The signed-in trainer's own account state. */
export function useMine({ session: { gymId, userId } }: Pick<Gate, "session">) {
  return useQuery("coach-self:" + gymId + userId, async () => (await services()).coaching.mine(gymId));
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
