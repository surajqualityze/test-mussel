"use client";

import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { TrainingAction } from "@/services/contracts/training";
import type { GymId, MemberId } from "@/types/primitives";

export const useCoaching = (gym:GymId,member:MemberId,minute:string) =>
  useQuery("coaching:"+member+":"+minute,async ()=>(await services()).training.read(gym));
export const changeTraining = (gym:GymId,action:TrainingAction) =>
  toActionResult(async ()=>(await services()).training.update(gym,action),"mock");
