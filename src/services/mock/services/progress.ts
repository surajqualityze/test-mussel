// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// SA-2 uses the goal effective at the start of each gym week.
import { setWeeklyGoalSchema, type ProgressService } from "@/services/contracts/progress";
import { memberIdSchema } from "@/services/contracts/common";
import type { IsoDate, MemberId } from "@/types/primitives";
import { dayHours } from "../rules/attendance";
import { isoWeekStart, gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import { goalForWeek, gymStreak, workoutStreak } from "../rules/streaks";
import { copy, type Runtime } from "../runtime/context";
import { findMember } from "./members";

export type DemoProgressService = Pick<ProgressService, "memberStreaks" | "goals" | "setWeeklyGoal">;

export function createMockProgressService(rt: Runtime): DemoProgressService {
  return {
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
