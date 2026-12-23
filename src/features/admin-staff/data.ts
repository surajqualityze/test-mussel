"use client";

import type { Gate } from "@/features/auth/components/SessionGate";
import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { StaffService } from "@/services/contracts/staff";

export function useStaff({ session: { gymId, userId } }: Gate, revision: number) {
  return useQuery("staff:" + gymId + userId + revision, async () => (await services()).staff.directory(gymId));
}

export function staffAction<T>(run: (api: StaffService) => Promise<T>) {
  return toActionResult(async () => run((await services()).staff), "mock");
}
