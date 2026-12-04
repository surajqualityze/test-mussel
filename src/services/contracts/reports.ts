// ReportsService (`admin_overview`, `report_*`; BUSINESS-ANALYTICS §5).
// CONTRACT ONLY: shapes are fixed now; demo implementations and calculations come in F8 (C-49).

import { z } from "zod";
import { reportGrains } from "@/types/enums";
import type {
  AdminOverview,
  AttendanceReport,
  PeakHoursReport,
  PlanPerformanceReport,
  RetentionReport,
  RevenueReport,
} from "@/types/domain/reports";
import type { GymId, IsoDate } from "@/types/primitives";
import { dateRangeSchema, type DateRange } from "./common";

export const revenueReportSchema = z.intersection(dateRangeSchema, z.object({ grain: z.enum(reportGrains) }));
export type RevenueReportInput = z.output<typeof revenueReportSchema>;

export const retentionReportSchema = z.object({ months: z.number().int().min(1).max(24).default(12) });
export type RetentionReportInput = z.output<typeof retentionReportSchema>;

export interface ReportsService {
  /** Financial block only with `dashboard.financial`. */
  adminOverview(gymId: GymId, today: IsoDate): Promise<AdminOverview>;
  /** `reports.financial`. */
  revenue(gymId: GymId, input: RevenueReportInput): Promise<RevenueReport>;
  /** `reports.operational`. */
  attendance(gymId: GymId, range: DateRange): Promise<AttendanceReport>;
  peakHours(gymId: GymId, range: DateRange): Promise<PeakHoursReport>;
  retention(gymId: GymId, input: RetentionReportInput): Promise<RetentionReport>;
  /** `reports.financial`. */
  planPerformance(gymId: GymId, range: DateRange): Promise<PlanPerformanceReport>;
}
