"use client";

import { services, useQuery } from "@/features/member/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { Page } from "@/services/contracts/common";
import { addDays } from "@/lib/iso-date";
import type { IsoDate, LeadId, MemberId } from "@/types/primitives";

async function collect<T>(request: (cursor: string | null) => Promise<Page<T>>) {
  const rows: T[] = [];
  let cursor: string | null = null;
  do {
    const page: Page<T> = await request(cursor);
    rows.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return rows;
}

export function useVisits({ session: { gymId, userId } }: Gate, from: IsoDate, to: IsoDate, memberId?: MemberId) {
  return useQuery("visits:" + [gymId, userId, from, to, memberId].join(":"), async () => {
    const { attendance } = await services();
    await attendance.currentlyInside(gymId);
    return collect((cursor) =>
      attendance.listSessions(gymId, { from, to, memberId, overrideOnly: false }, { cursor, limit: 100 }),
    );
  });
}

export function useHistory({ permissions, session: { gymId, userId } }: Gate) {
  return useQuery(permissions.includes("payments.view_all") ? "history:" + gymId + userId : null, async () =>
    (await services()).payments.history(gymId),
  );
}

export function useRecordedByMe({ session: { gymId, userId } }: Gate, today: IsoDate) {
  return useQuery("recorded:" + gymId + userId + today, async () => (await services()).payments.recordedByMe(gymId));
}

export function useLeads({ session: { gymId, userId } }: Gate) {
  return useQuery("leads:" + gymId + userId, async () => {
    const { leads } = await services();
    return collect((cursor) => leads.list(gymId, {}, { cursor, limit: 100 }));
  });
}

export function useLeadTeam({ session: { gymId, userId } }: Gate) {
  return useQuery("lead-team:" + gymId + userId, async () => (await services()).leads.team(gymId));
}

export function useLead({ session: { gymId, userId } }: Gate, id: LeadId) {
  return useQuery("lead:" + gymId + userId + id, async () => (await services()).leads.detail(gymId, id));
}

import type { ExpensesService } from "@/services/contracts/expenses";
import type { PlansService } from "@/services/contracts/plans";
import { toActionResult } from "@/lib/result";

export function useExpenses({ permissions, session: { gymId, userId } }: Gate, from: IsoDate, to: IsoDate) {
  return useQuery(
    permissions.includes("expenses.manage") ? "expenses:" + [gymId, userId, from, to].join(":") : null,
    async () => {
      const { expenses } = await services();
      const categories = await expenses.categories(gymId);
      const entries = await collect((cursor) => expenses.list(gymId, { from, to }, { cursor, limit: 100 }));
      return { categories, entries };
    },
  );
}

export function expenseAction<T>(run: (api: ExpensesService) => Promise<T>) {
  return toActionResult(async () => run((await services()).expenses), "mock");
}

export function planAction<T>(run: (api: PlansService) => Promise<T>) {
  return toActionResult(async () => run((await services()).plans), "mock");
}

export function useRequests({ session: { gymId, userId } }: Gate) {
  return useQuery("requests:" + gymId + userId, async () => (await services()).memberships.requests(gymId));
}

export function useSpecialDates({ session: { gymId, userId } }: Gate, today: IsoDate) {
  return useQuery("special:" + gymId + userId + today, async () =>
    (await services()).gym.listOverrides(gymId, { from: today, to: addDays(today, 365) }),
  );
}

export function useGymSettings({ session: { gymId, userId } }: Gate, today: IsoDate) {
  return useQuery("settings:" + gymId + userId + today, async () => {
    const { gym } = await services();
    const [profile, settings, hours] = await Promise.all([gym.getGym(gymId), gym.getSettings(gymId), gym.getHours(gymId)]);
    return { profile, settings, hours };
  });
}

export function gymAction<T>(run: (api: import("@/services/contracts/gym").GymService) => Promise<T>) {
  return toActionResult(async () => run((await services()).gym), "mock");
}
