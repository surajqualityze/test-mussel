"use client";

import { services } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { AttendanceSessionId, GymId } from "@/types/primitives";

export const issuePass = (gym: GymId, session: AttendanceSessionId | null) =>
  toActionResult(async () => (await services()).attendance.issueDemoPass(gym,session), "mock");

export const simulateReception = (gym: GymId, id: string) =>
  toActionResult(async () => (await services()).attendance.simulateReception(gym,id), "mock");
