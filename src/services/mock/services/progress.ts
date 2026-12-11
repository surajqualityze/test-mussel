// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// MockProgressService, Phase 1A part (C-62): only `memberStreaks`, the `member_streaks` read the
// member app's Home needs. It runs the approved F2c rules (SA-1 gym streak, SA-2 workout streak)
// over the member's attendance credits and the gym's hours; nothing is stored (SA-3). Body
// metrics, goals and achievements stay contract-only until their milestone.
//
// Workout sessions don't exist in the demo yet, so the workout streak is computed from none (0)
// and the weekly goal is the documented default (A-10: 3): accurate for this data, not invented.

import type { ProgressService } from "@/services/contracts/progress";
import { memberIdSchema } from "@/services/contracts/common";
import type { IsoDate, MemberId } from "@/types/primitives";
import { dayHours } from "../rules/attendance";
import { isoWeekStart } from "../rules/calendar";
import { fail } from "../rules/fail";
import { goalForWeek, gymStreak, workoutStreak } from "../rules/streaks";
import { copy, type Runtime } from "../runtime/context";
import { findMember } from "./members";

export type DemoProgressService = Pick<ProgressService, "memberStreaks">;

export function createMockProgressService(rt: Runtime): DemoProgressService {
  return {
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
      const workout = workoutStreak({ completedAt: [], goalChanges: [], today: a.today });
      return copy({
        gym: { current: gym.current, longest: gym.longest },
        workout,
        weeklyGoal: { target: goalForWeek(isoWeekStart(a.today), []), completedThisWeek: 0 },
      });
    },
  };
}
