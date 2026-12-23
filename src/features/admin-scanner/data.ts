"use client";

import type { Gate } from "@/features/auth/components/SessionGate";
import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { DeskScanner } from "@/services/contracts/desk-scanner";

export function useShiftStaff({ session: { gymId, userId } }: Gate) {
  return useQuery("shift:" + gymId + userId, async () => (await services()).attendance.desk.trainers(gymId));
}
export function scannerAction<T>(run: (api: DeskScanner) => Promise<T>) {
  return toActionResult(async () => run((await services()).attendance.desk), "mock");
}
