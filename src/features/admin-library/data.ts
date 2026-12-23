"use client";
import type { Gate } from "@/features/auth/components/SessionGate";
import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { LibraryService } from "@/services/contracts/admin-library";

export function useLibrary({ session: { gymId, userId } }: Gate) {
  return useQuery("library:" + gymId + userId, async () => (await services()).library.list(gymId));
}

export function libraryAction<T>(run: (api: LibraryService) => Promise<T>) {
  return toActionResult(async () => run((await services()).library), "mock");
}
