import { freezeRanges } from "../rules/membership-status";
import { addDays } from "@/lib/iso-date";
import { membershipRequestSchema, memberActionSchema, type MemberAccountService } from "@/services/contracts/member-account";
import { verifyDemoPassword } from "./auth";
import type { GymId } from "@/types/primitives";
import { fail } from "../rules/fail";
import type { Runtime } from "../runtime/context";
import { toMembershipView, toMemberSelf } from "../runtime/mappers";

export function createMemberAccount(rt: Runtime): MemberAccountService {
  async function self(gymId: GymId) {
    await rt.enter();
    const a = rt.actor(gymId);
    if (!a.member || !a.session.memberId || a.user.onboarding === "password") fail("FORBIDDEN");
    return { user: a.user, member: a.member, today: a.today, now: a.now };
  }
  return {
    async requests(gymId) {
      const {user} = await self(gymId);
      return (user.membershipRequests ?? []).map(r => ({...r}));
    },
    async request(gymId, value, cancel) {
      const {member,user,today} = await self(gymId);
      const input = rt.parse(membershipRequestSchema,value);
      rt.write(d => {
        rt.sameGym(d,gymId);
        const target = d.users.find(u => u.id === user.id);
        const plan = d.memberships.find(m => m.memberId === member.id && m.id === input.id);
        if (!plan || !target) fail("NOT_FOUND");
        const requests = target.membershipRequests ??= [];
        const i = requests.findIndex(r => r.id === plan.id && r.kind === input.kind);
        if (cancel) {
          if (i >= 0) requests.splice(i,1);
          return;
        }
        const view = toMembershipView(d,plan,today);
        if (i >= 0 || view.status !== "active") fail("VALIDATION");
        if (input.kind === "pause") {
          const end = addDays(input.start,input.days-1);
          if (input.start < today) fail("FREEZE_BACKDATED");
          if (end > plan.effectiveEndDate) fail("FREEZE_OUTSIDE_TERM");
          if (view.freezeCountUsed >= plan.planSnapshot.maxFreezeCount || input.days+view.freezeDaysUsed > plan.planSnapshot.maxFreezeDays) fail("FREEZE_LIMIT_EXCEEDED");
          if (freezeRanges(plan,view.adjustments).some(a => a.start <= end && a.end >= input.start)) fail("FREEZE_OVERLAP");
        } else if (input.recipient.toUpperCase() === member.memberCode || member.phone?.endsWith(input.recipient.slice(-10))) fail("VALIDATION");
        requests.push(input);
      });
    },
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
