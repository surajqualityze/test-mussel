"use client";

import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { AttendanceSessionId, GymId, MemberId } from "@/types/primitives";

export const issuePass = (gym: GymId, session: AttendanceSessionId | null) =>
  toActionResult(async () => (await services()).attendance.issueDemoPass(gym,session), "mock");

export const simulateReception = (gym: GymId, id: string) =>
  toActionResult(async () => (await services()).attendance.simulateReception(gym,id), "mock");

export function useDemoPhone(gym: GymId, member: MemberId) {
  return useQuery("demo-phone:"+member,async () => (await services()).attendance.demoPhone(gym));
}

export const simulatePhoneChange = (gym: GymId, action: "new" | "verify") =>
  toActionResult(async () => (await services()).attendance.simulatePhoneChange(gym,action), "mock");
