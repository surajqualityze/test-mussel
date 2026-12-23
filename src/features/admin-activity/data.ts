"use client";
import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { NoticeGroup } from "@/services/contracts/admin-activity";
import type { Gate } from "@/features/auth/components/SessionGate";

export function useAudit({ session: { gymId, userId } }: Gate) {
  return useQuery("audit:" + gymId + userId, async () => (await services()).activity.history(gymId));
}
export function useNotices({ session: { gymId, userId } }: Gate) {
  return useQuery("notices:" + gymId + userId, async () => (await services()).activity.notices(gymId));
}
export function useMuted({ session: { gymId, userId } }: Gate) {
  return useQuery("muted:" + gymId + userId, async () => (await services()).activity.muted(gymId));
}
export function mute(gate: Gate, groups: NoticeGroup[]) {
  return toActionResult(async () => (await services()).activity.mute(gate.session.gymId, groups), "mock");
}
export function markRead(gate: Gate, keys: string[], unread = false) {
  return toActionResult(async () => (await services()).activity.read(gate.session.gymId, keys, unread), "mock");
}
