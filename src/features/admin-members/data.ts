"use client";

import { services, useQuery } from "@/features/member/data";
import { toActionResult } from "@/lib/result";
import type { MembersService } from "@/services/contracts/members";

export function memberAction<T>(run: (members: MembersService) => Promise<T>) {
  return toActionResult(async () => run((await services()).members), "mock");
}
import type { GymId, MemberId, UserId, PlanId, PaymentId } from "@/types/primitives";
import type { ChangePlan, PreviewMembershipInput } from "@/services/contracts/memberships";

export function useAccount(gym: GymId, user: UserId, member: MemberId) {
  return useQuery(`admin-account:${gym}:${user}:${member}`, async () => {
    const api = await services();
    const [detail, terms, ledger] = await Promise.all([
      api.members.detail(gym, member),
      api.memberships.listForMember(gym, member),
      api.payments.memberPayments(gym, member),
    ]);
    return { detail, terms, ledger };
  });
}

export function usePlans(gym: GymId) {
  return useQuery("admin-plans:" + gym, async () => (await services()).plans.list(gym));
}

export function useDiscounts(gym: GymId, plan?: PlanId) {
  return useQuery(plan ? "admin-discounts:" + gym + plan : null, async () => (await services()).plans.discounts(gym, plan!));
}

export function usePreview(gym: GymId, terms: PreviewMembershipInput | ChangePlan | null) {
  return useQuery(terms ? "admin-sale:" + gym + JSON.stringify(terms) : null, async () => {
    const api = await services();
    return terms && "endOn" in terms ? api.memberships.previewChange(gym, terms) : api.memberships.preview(gym, terms!);
  });
}

export function useReceipt(gym: GymId, id: PaymentId) {
  return useQuery("receipt:" + gym + id, async () => (await services()).payments.receipt(gym, id));
}

type AdminServices = Pick<Awaited<ReturnType<typeof services>>, "memberships" | "payments" | "attendance" | "leads">;
export function deskAction<T>(run: (api: AdminServices) => Promise<T>) {
  return toActionResult(async () => run(await services()), "mock");
}

export function useDirectory(gym: GymId, user: UserId) {
  return useQuery(`directory:${gym}:${user}`, async () => (await services()).members.directory(gym));
}

export function useMemberDetail(gym: GymId, user: UserId, id: MemberId) {
  return useQuery(`member-detail:${gym}:${user}:${id}`, async () => (await services()).members.detail(gym, id));
}
