// Report shapes from BUSINESS-ANALYTICS §5 and QR-ATTENDANCE §5 (metric definitions there are
// authoritative).
//
// Conventions: money in paise; rates are fractions 0–1 (null when the denominator is 0 or the
// period isn't complete); periods are inclusive gym-local dates. Revenue is cash basis (A-08).
// Test members (`isTest`) are excluded from every figure.

import type { PaymentMethod, ReportGrain } from "@/types/enums";
import type { ExpenseCategoryId, IsoDate, MemberCode, MemberId, Paise, PlanId } from "@/types/primitives";

export interface ReportPeriod {
  from: IsoDate;
  to: IsoDate;
}

/** Members block (BUSINESS-ANALYTICS §5 Members), on one date. */
export interface MemberCounts {
  /** Registered and not deactivated. */
  total: number;
  /** Distinct members whose membership is active or grace on the date. */
  active: number;
  expired: number;
  expiringSoon: number;
  frozen: number;
  withBalanceDue: number;
}

/** Attendance metrics (QR-ATTENDANCE §5), kept separate as the spec requires. */
export interface AttendanceCounts {
  uniqueVisitors: number;
  credits: number;
  /** Sessions not voided. */
  sessions: number;
  completedVisits: number;
  autoClosedSessions: number;
  /** Mean of completed sessions only; auto-closed durations are excluded. */
  avgCompletedVisitSeconds: number | null;
}

/** `admin_overview(gym, today)`. The financial block is present only with `dashboard.financial`. */
export interface AdminOverview {
  asOf: IsoDate;
  members: MemberCounts & { newThisMonth: number };
  today: AttendanceCounts & { insideNow: number };
  atRiskMembers: number;
  financial: {
    collectionsToday: Paise;
    collectionsMonth: Paise;
    refundsMonth: Paise;
    netRevenueMonth: Paise;
    outstanding: Paise;
    expensesMonth: Paise;
    estimatedProfitMonth: Paise;
  } | null;
}

export interface RevenueBucket {
  /** First day of the day/week/month bucket. */
  periodStart: IsoDate;
  collections: Paise;
  refunds: Paise;
  netRevenue: Paise;
  byMethod: Record<PaymentMethod, Paise>;
}

export interface MembershipSales {
  count: number;
  total: Paise;
  newCount: number;
  newTotal: Paise;
  renewalCount: number;
  renewalTotal: Paise;
}

/** `report_revenue(gym, from, to, grain)`, with expenses and estimated profit (owner only). */
export interface RevenueReport extends ReportPeriod {
  grain: ReportGrain;
  collections: Paise;
  refunds: Paise;
  netRevenue: Paise;
  buckets: RevenueBucket[];
  membershipSales: MembershipSales;
  discountsGiven: Paise;
  /** As of `to`. */
  outstanding: Paise;
  expenses: { total: Paise; byCategory: { categoryId: ExpenseCategoryId; name: string; amount: Paise }[] };
  /** Net revenue − expenses; labelled "Estimated" because revenue isn't accrual-matched. Can be negative. */
  estimatedProfit: number;
  /** estimatedProfit ÷ netRevenue. */
  profitMargin: number | null;
}

export interface AtRiskMember {
  memberId: MemberId;
  memberCode: MemberCode;
  fullName: string;
  lastCreditOn: IsoDate | null;
}

/** `report_attendance(gym, from, to)`. */
export interface AttendanceReport extends ReportPeriod {
  totals: AttendanceCounts;
  /** Credits in period ÷ average active members in period. */
  avgVisitsPerActiveMember: number | null;
  daily: ({ date: IsoDate } & Pick<AttendanceCounts, "uniqueVisitors" | "credits" | "sessions">)[];
  monthly: { month: string; credits: number }[];
  /** Active members with no credit in the last 14 days. */
  atRiskMembers: AtRiskMember[];
}

/** `report_peak_hours(gym, from, to)`: sessions by weekday and check-in hour (gym-local). */
export interface PeakHoursReport extends ReportPeriod {
  cells: { weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; hour: number; sessions: number }[];
}

/** One month in the renewal/churn table (A-13). */
export interface RetentionMonth {
  /** `YYYY-MM`. */
  month: string;
  endingMemberships: number;
  renewed: number;
  renewalRate: number | null;
  /** 1 − renewal rate; null while the renewal window is still open. */
  churnRate: number | null;
  pending: boolean;
}

export interface RetentionCohort {
  /** `YYYY-MM` the members joined. */
  cohortMonth: string;
  joined: number;
  /** Share with an active membership k months later; null until that month has passed. */
  retained: { k1: number | null; k3: number | null; k6: number | null; k12: number | null };
}

export interface GrowthMonth {
  month: string;
  activeMembers: number;
  newMembers: number;
  churnedMembers: number;
  netChange: number;
}

/** `report_retention(gym, months)`. */
export interface RetentionReport {
  months: RetentionMonth[];
  cohorts: RetentionCohort[];
  growth: GrowthMonth[];
  /** Mean paid time per member, first start to last end (today at the latest), in months. */
  avgMembershipMonths: number | null;
  /** Memberships sold this month to members whose last one ended before the renewal window. */
  winBacks: number;
  /** Members without a current membership, by the reason staff recorded when cancelling. */
  lapsedReasons: { reason: string | null; count: number }[];
}

/** `report_plan_performance`. */
export interface PlanPerformanceReport extends ReportPeriod {
  plans: {
    planId: PlanId;
    planName: string;
    salesCount: number;
    totalFinalPrice: Paise;
    totalCollected: Paise;
    /** Share of sales count in the period. */
    shareOfSales: number | null;
    /** Average discount as a percentage (0–100). */
    avgDiscountPercent: number | null;
    /** Members on the plan at the end of the period. */
    active: number;
    /** Renewals among the period's sales. */
    renewed: number;
    /** Renewed ÷ ending memberships of this plan in the period (A-13). */
    renewalRate: number | null;
  }[];
}
