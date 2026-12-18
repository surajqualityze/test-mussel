import { memberActionSchema, type MemberAccountService } from "@/services/contracts/member-account";
import { verifyDemoPassword } from "./auth";
import type { GymId } from "@/types/primitives";
import { fail } from "../rules/fail";
import type { Runtime } from "../runtime/context";
import { toMemberSelf } from "../runtime/mappers";

export function createMemberAccount(rt: Runtime): MemberAccountService {
  async function self(gymId: GymId) {
    await rt.enter();
    const a = rt.actor(gymId);
    if (!a.member || !a.session.memberId || a.user.onboarding === "password") fail("FORBIDDEN");
    return { user: a.user, member: a.member, now: a.now };
  }
  return {
    async settings(gymId) {
      const { user } = await self(gymId);
      return { requested: !!user.deletionRequestedAt, preferences: { ...(user.preferences ?? { workouts: true, membership: true, announcements: true, achievements: false }) } };
    },
    async update(gymId, action) {
      const { user, now } = await self(gymId);
      const input = rt.parse(memberActionSchema, action);
      if (input.type === "password") {
        verifyDemoPassword(user.email, input.current);
        if (input.confirmPassword !== input.password || input.password === input.current) fail("VALIDATION");
        return; // C-53 D2: validate and discard. Demo credentials never change.
      }
      rt.write((d) => {
        const target = d.users.find((u) => u.id === user.id);
        if (!target) fail("UNAUTHENTICATED");
        if (input.type === "preferences") target.preferences = input.preferences;
        else if (input.type === "delete") target.deletionRequestedAt ??= now;
        else {
          const feedback = target.feedback ??= [];
          feedback.push({ category: input.category, message: input.message, at: now,
            rating: input.type === "feedback" ? input.rating : null, attachment: input.type === "report" ? input.attachment : null });
        }
      });
    },
    async download(gymId) {
      const { member } = await self(gymId);
      const d = rt.data();
      const visits = d.sessions.filter((s) => s.memberId === member.id && s.status !== "voided")
        .map(({ checkInAt, checkOutAt, durationSeconds }) => ({ checkInAt, checkOutAt, durationSeconds }));
      const workouts = d.workoutSessions.filter((s) => s.memberId === member.id)
        .map(({ startedAt, completedAt, status, exercises, notes }) => ({ startedAt, completedAt, status, exercises, notes }));
      return JSON.stringify({ profile: toMemberSelf(member), visits, workouts }, null, 2);
    },
  };
}
