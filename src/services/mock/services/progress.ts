import { belts } from "@/types/domain/belts";
import type { MemberAchievement } from "@/types/domain/progress";
import type { MemberAchievementId } from "@/types/primitives";
import { addDays } from "@/lib/iso-date";
import type { BodyMetricType } from "@/types/domain/progress";
import type { BodyMetricId, BodyMetricTypeId } from "@/types/primitives";
// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// SA-2 uses the goal effective at the start of each gym week.
import { bodyMetricProblem, recordBodyMetricSchema, setWeeklyGoalSchema, type ProgressService } from "@/services/contracts/progress";
import { memberIdSchema } from "@/services/contracts/common";
import type { IsoDate, MemberId } from "@/types/primitives";
import { dayHours } from "../rules/attendance";
import { isoWeekStart, gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import { goalForWeek, gymStreak, workoutStreak } from "../rules/streaks";
import { copy, type Runtime } from "../runtime/context";
import { findMember } from "./members";

export type DemoProgressService = Pick<ProgressService, "metricTypes" | "bodyMetrics" | "recordBodyMetric" | "acknowledgeAchievement" | "memberAchievements" | "memberStreaks" | "goals" | "setWeeklyGoal">;

const types: BodyMetricType[] = ["Weight","Body fat","Waist","Chest","Hips","Thigh","Upper arm"].map((label,i) => ({
  id: ("60000000-0000-4000-8000-00000000000"+i) as BodyMetricTypeId,
  key:label.toLowerCase().replace(" ","_"), label, gymId:null, isActive:true, sortOrder:i,
  unit:i === 0 ? "kg" : i === 1 ? "%" : "cm",
}));

export function createMockProgressService(rt: Runtime): DemoProgressService {
  return {
    async metricTypes(gymId) {
      await rt.enter();
      if (!rt.actor(gymId).session.memberId) fail("FORBIDDEN");
      return copy(types);
    },
    async bodyMetrics(gymId,memberId) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!memberId || a.session.memberId !== memberId || a.member?.status !== "active") fail("FORBIDDEN");
      return copy(a.user.metrics ?? []).sort((a,b) => a.measuredOn.localeCompare(b.measuredOn));
    },
    async recordBodyMetric(gymId,value) {
      await rt.enter();
      const a = rt.actor(gymId);
      const input = rt.parse(recordBodyMetricSchema,value);
      if (a.session.memberId !== input.memberId || a.member?.status !== "active") fail("FORBIDDEN");
      const metric = types.find(t=>t.id===input.metricTypeId);
      if (!metric) fail("NOT_FOUND");
      const problem = bodyMetricProblem(input,metric.unit,{today:a.today,earliest:addDays(a.member.joinedOn,-365)});
      if (problem) fail("VALIDATION",undefined,{[problem.path]:problem.message});
      return rt.write(d => {
        const user = d.users.find(u => u.id === a.user.id && u.memberId === input.memberId);
        if (!user) fail("FORBIDDEN");
        const rows = user.metrics ??= [];
        const row = rows.find(r => r.metricTypeId === input.metricTypeId && r.measuredOn === input.measuredOn);
        if (row) {
          (user.metricHistory ??= []).push({...row});
          Object.assign(row,input,{recordedBy:a.user.id});
          return copy(row);
        }
        const next = {...input,id:rt.newId() as BodyMetricId,recordedBy:a.user.id,createdAt:a.now};
        rows.push(next);
        return copy(next);
      });
    },
    async goals(gymId, memberId) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!a.session.memberId || a.session.memberId !== memberId) fail("FORBIDDEN");
      const last = a.user.goals?.at(-1);
      return { memberId, weeklyWorkoutGoal: last?.goal ?? 3, updatedAt: last?.at ?? a.member!.createdAt, targetWeightKg: null, goalText: null };
    },

    async setWeeklyGoal(gymId, input) {
      await rt.enter();
      const a = rt.actor(gymId);
      const memberId = a.session.memberId;
      if (!memberId || a.user.onboarding === "password") fail("FORBIDDEN");
      const { weeklyWorkoutGoal } = rt.parse(setWeeklyGoalSchema, input);
      return rt.write((d) => {
        const owner = d.users.find((u) => u.id === a.user.id && u.memberId === memberId);
        if (!owner) fail("FORBIDDEN");
        const goals = owner.goals ??= [];
        const sameDay = goals.find((change) => change.changedOn === a.today);
        if (sameDay) Object.assign(sameDay, { goal: weeklyWorkoutGoal, at: a.now });
        else goals.push({ changedOn: a.today, goal: weeklyWorkoutGoal, at: a.now });
        goals.sort((l, r) => l.changedOn.localeCompare(r.changedOn));
        return { memberId, weeklyWorkoutGoal, updatedAt: a.now, targetWeightKg: null, goalText: null };
      });
    },

    async acknowledgeAchievement(gymId, memberId, id) {
      const earned = await this.memberAchievements(gymId, memberId);
      if (!earned.some(award => award.id === id)) fail("NOT_FOUND");
      const a = rt.actor(gymId);
      if (a.session.memberId !== memberId) fail("FORBIDDEN");
      return rt.write(d => {
        rt.sameGym(d,gymId);
        const user = d.users.find(u => u.id === a.user.id && u.memberId === memberId);
        if (!user) fail("FORBIDDEN");
        user.seenAwards = earned.filter(award => award.id === id || user.seenAwards?.includes(award.id)).map(award => award.id);
      });
    },

    async memberAchievements(gymId, memberId) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!memberId || a.session.memberId !== memberId || a.member?.status !== "active") fail("FORBIDDEN");
      const d = rt.data();
      const credits = new Map(d.dailyCredits.filter(c => c.memberId === memberId).map(c => [c.gymDate,c]));
      const earned: MemberAchievement[] = [];
      gymStreak({today:a.today,creditDates:credits.keys(),isClosed:date=>dayHours(date,d.hours,d.overrides).isClosed},(date,run)=>{
        const belt = belts[earned.length];
        const credit = credits.get(date);
        if (credit && belt && belt.days === run) earned.push({
          id:String(credit.firstSessionId) as MemberAchievementId, memberId, achievementKey:belt.name,
          acknowledged:a.user.seenAwards?.includes(credit.firstSessionId) ?? false,
          earnedAt:credit.firstCheckInAt, context:{date},
        });
      });
      return earned;
    },
    async memberStreaks(gymId, memberId) {
      await rt.enter();
      const a = rt.actor(gymId);
      const id = rt.parse(memberIdSchema, memberId) as MemberId;
      const self = a.session.memberId === id;
      // Members see only their own streaks (STREAKS §11); staff who can view members see anyone's.
      if (!self && !a.can("members.view")) fail("FORBIDDEN");
      const d = rt.data();
      const member = findMember(d, id);
      // AU-3: an inactive member sees only their profile.
      if (self && member.status !== "active") fail("MEMBER_INACTIVE");

      const isClosed = (date: IsoDate) => dayHours(date, d.hours, d.overrides).isClosed;
      const gym = gymStreak({ creditDates: d.dailyCredits.filter((c) => c.memberId === id).map((c) => c.gymDate), today: a.today, isClosed });
      const changes = d.users.find((u) => u.memberId === id)?.goals ?? [];
      const week = isoWeekStart(a.today);
      const completedAt = d.workoutSessions.flatMap((s) => s.memberId === id && s.status === "completed" && s.completedAt ? [s.completedAt] : []);
      const workout = workoutStreak({ completedAt, goalChanges: changes, today: a.today });
      return copy({
        gym: { current: gym.current, longest: gym.longest },
        workout,
        weeklyGoal: { target: goalForWeek(week, changes), completedThisWeek: completedAt.filter((at) => isoWeekStart(gymDate(at)) === week).length },
      });
    },
  };
}
