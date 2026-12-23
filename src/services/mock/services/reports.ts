// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Demo figures are not financial records.
//
// ReportsService (BUSINESS-ANALYTICS §5): every figure is computed from the demo rows with the F2
// rules, never stored. Test members (`isTest`) are left out of every figure.

import { dateRangeSchema } from "@/services/contracts/common";
import { retentionReportSchema, revenueReportSchema, type ReportsService } from "@/services/contracts/reports";
import type { Payment } from "@/types/domain/payments";
import type { AttendanceCounts, RetentionCohort } from "@/types/domain/reports";
import { paymentMethods } from "@/types/enums";
import type { PermissionKey } from "@/lib/permissions/keys";
import type { GymId, IsoDate, MemberId, Paise } from "@/types/primitives";
import { gymDateOf, GYM_TIME_ZONE } from "../clock";
import { addDays, daysBetween, isoWeekday, isoWeekStart, monthEnd, monthStart } from "../rules/calendar";
import { monthRetention } from "../rules/retention";
import { cashRevenue } from "../rules/revenue";
import { copy, type Runtime } from "../runtime/context";
import { outstandingOf, validityOf } from "../runtime/mappers";
import type { DemoData, MemberRecord } from "../store/records";
import { book } from "./expenses";

/** Members with no visit for this long are at risk (BUSINESS-ANALYTICS §5). */
const AT_RISK_DAYS = 14;
const hourOf = new Intl.DateTimeFormat("en-GB", { timeZone: GYM_TIME_ZONE, hour: "2-digit", hourCycle: "h23" });

/** The month `back` months before the one containing `date`, as its first day. */
function monthsBack(date: IsoDate, back: number): IsoDate {
  let first = monthStart(date);
  for (let i = 0; i < back; i++) first = monthStart(addDays(first, -1));
  return first;
}
const monthsAfter = (first: IsoDate, k: number) => {
  let next = first;
  for (let i = 0; i < k; i++) next = addDays(monthEnd(next), 1);
  return next;
};

export function createReports(rt: Runtime): ReportsService {
  async function enter(gymId: GymId, permission: PermissionKey) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, permission);
    return { a, d: withoutTests(rt.data()) };
  }

  /** The same tables without test members' rows. */
  function withoutTests(d: DemoData): DemoData {
    const tests = new Set<string>(d.members.filter((m) => m.isTest).map((m) => m.id));
    if (!tests.size) return d;
    const real = (row: { memberId: string }) => !tests.has(row.memberId);
    return {
      ...d,
      members: d.members.filter((m) => !m.isTest),
      memberships: d.memberships.filter(real),
      payments: d.payments.filter(real),
      sessions: d.sessions.filter(real),
      dailyCredits: d.dailyCredits.filter(real),
    };
  }

  /** Frozen members still pay, so they count as active (BUSINESS-ANALYTICS edge cases). */
  const activeOn = (d: DemoData, m: MemberRecord, on: IsoDate) =>
    m.joinedOn <= on && ["active", "grace", "frozen"].includes(validityOf(d, m.id, on).status);
  const activeMembers = (d: DemoData, on: IsoDate) => d.members.filter((m) => m.status === "active" && activeOn(d, m, on));

  function attendanceCounts(d: DemoData, from: IsoDate, to: IsoDate): AttendanceCounts {
    const sessions = d.sessions.filter((s) => s.status !== "voided" && s.gymDate >= from && s.gymDate <= to);
    const completed = sessions.filter((s) => s.status === "completed" && s.durationSeconds !== null);
    return {
      uniqueVisitors: new Set(sessions.map((s) => s.memberId)).size,
      credits: d.dailyCredits.filter((c) => c.gymDate >= from && c.gymDate <= to).length,
      sessions: sessions.length,
      completedVisits: completed.length,
      autoClosedSessions: sessions.filter((s) => s.status === "auto_closed").length,
      avgCompletedVisitSeconds: completed.length ? completed.reduce((n, s) => n + s.durationSeconds!, 0) / completed.length : null,
    };
  }

  function atRisk(d: DemoData, on: IsoDate) {
    const last = new Map<MemberId, IsoDate>();
    for (const c of d.dailyCredits) if (c.gymDate <= on && c.gymDate > (last.get(c.memberId) ?? "")) last.set(c.memberId, c.gymDate);
    return activeMembers(d, on)
      .map((m) => ({ memberId: m.id, memberCode: m.memberCode, fullName: m.fullName, lastCreditOn: last.get(m.id) ?? null }))
      .filter((m) => !m.lastCreditOn || daysBetween(m.lastCreditOn, on) >= AT_RISK_DAYS)
      .sort((x, y) => ((x.lastCreditOn ?? "") < (y.lastCreditOn ?? "") ? 1 : -1));
  }

  function lapses(d: DemoData, today: IsoDate) {
    const month = monthStart(today);
    const reasons = new Map<string | null, number>();
    const lengths: number[] = [];
    let winBacks = 0;
    for (const m of d.members) {
      const all = d.memberships.filter((x) => x.memberId === m.id && x.startDate <= today).sort((x, y) => (x.startDate < y.startDate ? -1 : 1));
      const kept = all.filter((x) => x.cancelledAt === null);
      if (kept.length) {
        const end = kept.at(-1)!.effectiveEndDate;
        lengths.push((daysBetween(kept[0]!.startDate, end < today ? end : today) + 1) / 30.44);
      }
      winBacks += kept.filter((x, i) => i > 0 && x.startDate >= month && daysBetween(kept[i - 1]!.effectiveEndDate, x.startDate) > d.settings.renewalWindowDays).length;
      if (all.length && !activeOn(d, m, today)) {
        const reason = all.at(-1)!.cancelReason;
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      }
    }
    return {
      avgMembershipMonths: lengths.length ? lengths.reduce((n, x) => n + x, 0) / lengths.length : null,
      winBacks,
      lapsedReasons: [...reasons].map(([reason, count]) => ({ reason, count })).sort((x, y) => Number(x.reason === null) - Number(y.reason === null) || y.count - x.count),
    };
  }

  const spentIn = (d: DemoData, from: IsoDate, to: IsoDate) => book(d).entries.filter((e) => !e.voidedAt && e.spentOn >= from && e.spentOn <= to);
  const total = (rows: readonly { amount: number }[]) => rows.reduce((n, r) => n + r.amount, 0) as Paise;
  const owed = (d: DemoData) => d.members.reduce((n, m) => n + outstandingOf(d, m.id), 0) as Paise;

  return {
    async adminOverview(gymId, today) {
      const { a, d } = await enter(gymId, "dashboard.operational");
      const { settings } = d;
      const current = d.members.filter((m) => m.status === "active" && !m.anonymizedAt).map((m) => validityOf(d, m.id, today));
      const month = monthStart(today);
      const money = cashRevenue(d.payments, month, today);
      const spent = total(spentIn(d, month, today));
      return {
        asOf: today,
        members: {
          total: current.length,
          active: current.filter((v) => ["active", "grace", "frozen"].includes(v.status)).length,
          expired: current.filter((v) => v.status === "expired").length,
          expiringSoon: current.filter((v) => v.status === "active" && v.effectiveEndDate! <= addDays(today, settings.expiringSoonDays)).length,
          frozen: current.filter((v) => v.status === "frozen").length,
          withBalanceDue: a.can("payments.view_all") ? d.members.filter((m) => outstandingOf(d, m.id) > 0).length : 0,
          newThisMonth: d.members.filter((m) => m.joinedOn >= month && m.joinedOn <= today).length,
        },
        today: { ...attendanceCounts(d, today, today), insideNow: d.sessions.filter((s) => s.status === "open").length },
        atRiskMembers: atRisk(d, today).length,
        financial: a.can("dashboard.financial")
          ? {
              collectionsToday: cashRevenue(d.payments, today, today).collections,
              collectionsMonth: money.collections,
              refundsMonth: money.refunds,
              netRevenueMonth: money.net,
              outstanding: owed(d),
              expensesMonth: spent,
              estimatedProfitMonth: (money.net - spent) as Paise,
            }
          : null,
      };
    },

    async revenue(gymId, input) {
      const { d } = await enter(gymId, "reports.financial");
      const { from, to, grain } = rt.parse(revenueReportSchema, input);
      const { collections, refunds, net } = cashRevenue(d.payments, from, to);
      const start = grain === "day" ? (x: IsoDate) => x : grain === "week" ? isoWeekStart : monthStart;
      const buckets = [];
      for (let first = start(from); first <= to; ) {
        const next = grain === "month" ? addDays(monthEnd(first), 1) : addDays(first, grain === "week" ? 7 : 1);
        const [low, high] = [first < from ? from : first, addDays(next, -1) > to ? to : addDays(next, -1)];
        const one = cashRevenue(d.payments, low, high);
        const by = (method: string) => cashRevenue(d.payments.filter((p) => p.method === method || p.kind === "reversal"), low, high).net;
        buckets.push({
          periodStart: first,
          collections: one.collections,
          refunds: one.refunds,
          netRevenue: one.net,
          byMethod: Object.fromEntries(paymentMethods.map((m) => [m, by(m)])) as Record<(typeof paymentMethods)[number], Paise>,
        });
        first = next;
      }
      const sold = d.memberships.filter((m) => m.cancelledAt === null && gymDateOf(m.createdAt) >= from && gymDateOf(m.createdAt) <= to);
      const price = (rows: typeof sold) => rows.reduce((n, m) => n + m.finalPrice, 0) as Paise;
      const renewals = sold.filter((m) => m.renewedFromId);
      const fresh = sold.filter((m) => !m.renewedFromId);
      const spent = spentIn(d, from, to);
      const spentTotal = total(spent);
      return {
        from,
        to,
        grain,
        collections,
        refunds,
        netRevenue: net,
        buckets,
        membershipSales: {
          count: sold.length,
          total: price(sold),
          newCount: fresh.length,
          newTotal: price(fresh),
          renewalCount: renewals.length,
          renewalTotal: price(renewals),
        },
        discountsGiven: sold.reduce((n, m) => n + m.discountAmount, 0) as Paise,
        outstanding: owed({ ...d, payments: d.payments.filter((p: Payment) => p.paidOn <= to) }),
        expenses: {
          total: spentTotal,
          byCategory: book(d)
            .categories.map((c) => ({ categoryId: c.id, name: c.name, amount: total(spent.filter((e) => e.categoryId === c.id)) }))
            .filter((c) => c.amount > 0)
            .sort((x, y) => y.amount - x.amount),
        },
        estimatedProfit: net - spentTotal,
        profitMargin: net > 0 ? (net - spentTotal) / net : null,
      };
    },

    async attendance(gymId, range) {
      const { d } = await enter(gymId, "reports.operational");
      const { from, to } = rt.parse(dateRangeSchema, range);
      const totals = attendanceCounts(d, from, to);
      const daily = [];
      let activeDays = 0;
      for (let date = from; date <= to; date = addDays(date, 1)) {
        const { uniqueVisitors, credits, sessions } = attendanceCounts(d, date, date);
        daily.push({ date, uniqueVisitors, credits, sessions });
        activeDays += activeMembers(d, date).length;
      }
      const months = new Map<string, number>();
      for (const day of daily) months.set(day.date.slice(0, 7), (months.get(day.date.slice(0, 7)) ?? 0) + day.credits);
      return copy({
        from,
        to,
        totals,
        avgVisitsPerActiveMember: activeDays ? totals.credits / (activeDays / daily.length) : null,
        daily,
        monthly: [...months].map(([month, credits]) => ({ month, credits })),
        atRiskMembers: atRisk(d, to),
      });
    },

    async peakHours(gymId, range) {
      const { d } = await enter(gymId, "reports.operational");
      const { from, to } = rt.parse(dateRangeSchema, range);
      const cells = new Map<string, number>();
      for (const s of d.sessions) {
        if (s.status === "voided" || s.gymDate < from || s.gymDate > to) continue;
        const key = isoWeekday(s.gymDate) + ":" + Number(hourOf.format(new Date(s.checkInAt)));
        cells.set(key, (cells.get(key) ?? 0) + 1);
      }
      return {
        from,
        to,
        cells: [...cells].map(([key, sessions]) => {
          const [weekday, hour] = key.split(":").map(Number);
          return { weekday: weekday as 1 | 2 | 3 | 4 | 5 | 6 | 7, hour: hour!, sessions };
        }),
      };
    },

    async retention(gymId, input) {
      const { a, d } = await enter(gymId, "reports.operational");
      const { months } = rt.parse(retentionReportSchema, input);
      const firsts = Array.from({ length: months }, (_, i) => monthsBack(a.today, months - 1 - i));
      const everActive = (on: IsoDate) => new Set(d.members.filter((m) => activeOn(d, m, on)).map((m) => m.id));
      return {
        months: firsts.map((first) => {
          const r = monthRetention(d.memberships, first, a.today, d.settings.renewalWindowDays);
          return {
            month: r.month,
            endingMemberships: r.ending.length,
            renewed: r.renewed.length,
            renewalRate: r.renewalRate,
            churnRate: r.churnRate,
            pending: r.pending,
          };
        }),
        cohorts: firsts.map((first): RetentionCohort => {
          const joined = d.members.filter((m) => m.joinedOn >= first && m.joinedOn <= monthEnd(first));
          const share = (k: number) => {
            const at = monthEnd(monthsAfter(first, k));
            return at > a.today || !joined.length ? null : joined.filter((m) => activeOn(d, m, at)).length / joined.length;
          };
          return { cohortMonth: first.slice(0, 7), joined: joined.length, retained: { k1: share(1), k3: share(3), k6: share(6), k12: share(12) } };
        }),
        growth: firsts.map((first) => {
          const end = monthEnd(first) > a.today ? a.today : monthEnd(first);
          const before = everActive(addDays(first, -1));
          // Today excludes deactivated accounts, so the last point equals the Overview tile.
          const now = end === a.today ? new Set(activeMembers(d, end).map((m) => m.id)) : everActive(end);
          return {
            month: first.slice(0, 7),
            activeMembers: now.size,
            newMembers: d.members.filter((m) => m.joinedOn >= first && m.joinedOn <= end).length,
            churnedMembers: [...before].filter((id) => !now.has(id)).length,
            netChange: now.size - before.size,
          };
        }),
        ...lapses(d, a.today),
      };
    },

    async planPerformance(gymId, range) {
      const { a, d } = await enter(gymId, "reports.financial");
      const { from, to } = rt.parse(dateRangeSchema, range);
      const ends: ReturnType<typeof monthRetention>[] = [];
      for (let first = monthStart(from); first <= to; first = addDays(monthEnd(first), 1)) ends.push(monthRetention(d.memberships, first, a.today, d.settings.renewalWindowDays));
      const planOf = new Map<string, string>(d.memberships.map((m) => [m.id, m.planId]));
      const current = d.members.filter((m) => m.status === "active" && activeOn(d, m, to)).map((m) => validityOf(d, m.id, to).membershipId);
      const sold = d.memberships.filter((m) => m.cancelledAt === null && gymDateOf(m.createdAt) >= from && gymDateOf(m.createdAt) <= to);
      return {
        from,
        to,
        plans: d.plans
          .map((plan) => {
            const own = sold.filter((m) => m.planId === plan.id);
            const ids = new Set<string>(own.map((m) => m.id));
            const of = (rows: string[]) => rows.filter((id) => planOf.get(id) === plan.id).length;
            const ending = of(ends.flatMap((m) => m.ending));
            return {
              planId: plan.id,
              planName: plan.name,
              salesCount: own.length,
              totalFinalPrice: own.reduce((n, m) => n + m.finalPrice, 0) as Paise,
              totalCollected: cashRevenue(d.payments.filter((p) => p.membershipId && ids.has(p.membershipId)), "0000-01-01" as IsoDate, "9999-12-31" as IsoDate).net,
              shareOfSales: sold.length ? own.length / sold.length : null,
              avgDiscountPercent: own.length ? (own.reduce((n, m) => n + (m.listPrice ? m.discountAmount / m.listPrice : 0), 0) / own.length) * 100 : null,
              active: of(current.filter((id) => id !== null)),
              renewed: own.filter((m) => m.renewedFromId).length,
              renewalRate: ending ? of(ends.flatMap((m) => m.renewed)) / ending : null,
            };
          })
          .filter((p) => p.salesCount || p.active)
          .sort((x, y) => y.totalFinalPrice - x.totalFinalPrice),
      };
    },
  };
}
