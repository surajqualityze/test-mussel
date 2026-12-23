"use client";

import { services, useQuery } from "@/features/member/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import { toActionResult } from "@/lib/result";
import type { DateRange } from "@/services/contracts/common";
import type { ReportGrain } from "@/types/enums";
import type { IsoDate, PaymentId } from "@/types/primitives";

export function useChecked({ session: { gymId, userId }, permissions }: Gate) {
  return useQuery(permissions.includes("payments.view_all") ? "checked:" + gymId + userId : null, async () =>
    (await services()).activity.checked(gymId),
  );
}

export function checkPayments(gate: Gate, ids: PaymentId[]) {
  return toActionResult(async () => (await services()).activity.reconcile(gate.session.gymId, ids), "mock");
}

export function recordExport(gate: Gate, name: string) {
  return toActionResult(async () => (await services()).activity.recordExport(gate.session.gymId, name), "mock");
}

const id = ({ session: { gymId, userId } }: Gate) => gymId + userId;
const span = (r: DateRange) => r.from + r.to;

export function useOverview(gate: Gate, today: IsoDate) {
  return useQuery("overview:" + id(gate) + today, async () => (await services()).reports.adminOverview(gate.session.gymId, today));
}

/** Money reports are owner-only; reception's hooks stay idle. */
export function useRevenue(gate: Gate, range: DateRange, grain: ReportGrain, enabled = true) {
  return useQuery(enabled && gate.permissions.includes("reports.financial") ? "revenue:" + id(gate) + span(range) + grain : null, async () =>
    (await services()).reports.revenue(gate.session.gymId, { ...range, grain }),
  );
}

export function useAttendanceReport(gate: Gate, range: DateRange) {
  return useQuery("attendance-report:" + id(gate) + span(range), async () => (await services()).reports.attendance(gate.session.gymId, range));
}

export function usePeakHours(gate: Gate, range: DateRange) {
  return useQuery("peak:" + id(gate) + span(range), async () => (await services()).reports.peakHours(gate.session.gymId, range));
}

export function useRetention(gate: Gate, today: IsoDate) {
  return useQuery("retention:" + id(gate) + today, async () => (await services()).reports.retention(gate.session.gymId, { months: 12 }));
}

export function usePlanPerformance(gate: Gate, range: DateRange) {
  return useQuery(gate.permissions.includes("reports.financial") ? "plan-performance:" + id(gate) + span(range) : null, async () =>
    (await services()).reports.planPerformance(gate.session.gymId, range),
  );
}

export function useRecentScans(gate: Gate, today: IsoDate, limit = 5) {
  return useQuery("scans:" + id(gate) + today + limit, async () => (await services()).attendance.recentScans(gate.session.gymId, limit));
}
