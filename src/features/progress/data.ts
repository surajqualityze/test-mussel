"use client";

import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { GymId, MemberId, MemberAchievementId } from "@/types/primitives";
import type { RecordBodyMetricInput } from "@/services/contracts/progress";

export function useMeasurements(gym:GymId,member:MemberId) {
  return useQuery("measurements:"+member,async () => {
    const {progress} = await services();
    const [types,entries] = await Promise.all([progress.metricTypes(gym),progress.bodyMetrics(gym,member)]);
    return {types,entries};
  });
}

export const record = (gym:GymId,value:RecordBodyMetricInput) => toActionResult(async () =>
  (await services()).progress.recordBodyMetric(gym,value),"mock");

export function useAwards(gym:GymId,member:MemberId) {
  return useQuery("awards:"+member,async () => (await services()).progress.memberAchievements(gym,member));
}

export const acknowledgeAward = (gym: GymId, member: MemberId, id: MemberAchievementId) =>
  toActionResult(async () => (await services()).progress.acknowledgeAchievement(gym,member,id), "mock");
