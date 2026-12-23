// Admin overview and reports (BUSINESS-ANALYTICS §5) on the seeded demo gym.
import { expect, it } from "vitest";
import { expenseSchema } from "@/services/contracts/expenses";
import type { IsoDate } from "@/types/primitives";
import { demo, gymId, rejects } from "./helpers";

const today = "2026-12-04" as IsoDate;
const range = (from: string, to = today) => ({ from: from as IsoDate, to: to as IsoDate });

it("counts the overview from the same rows as the directory", async () => {
  const d = demo();
  await d.signIn("owner");
  const { members, financial } = await d.services.reports.adminOverview(gymId, today);
  const list = await d.services.members.directory(gymId);
  const live = list.filter((m) => m.status === "active");
  expect(members.total).toBe(live.length);
  expect(members.expired).toBe(live.filter((m) => m.validity.status === "expired").length);
  expect(members.expiringSoon).toBe(list.filter((m) => m.expiring && m.status === "active").length);
  expect(members.withBalanceDue).toBe(list.filter((m) => m.balanceDue).length);
  const spent = d.store.getSnapshot().data.expenseBook!.entries.filter((e) => !e.voidedAt && e.spentOn >= "2026-12-01" && e.spentOn <= today).reduce((n, e) => n + e.amount, 0);
  expect(spent).toBeGreaterThan(0);
  expect(financial!.estimatedProfitMonth).toBe(financial!.netRevenueMonth - spent);
});

it("takes expenses off estimated profit and keeps money from reception", async () => {
  const d = demo();
  await d.signIn("owner");
  const [category] = await d.services.expenses.categories(gymId);
  const before = await d.services.reports.revenue(gymId, { ...range("2026-12-01"), grain: "day" });
  const of = (r: typeof before) => r.expenses.byCategory.find((c) => c.categoryId === category!.id)?.amount ?? 0;
  await d.services.expenses.record(gymId, expenseSchema.parse({ categoryId: category!.id, amount: 50000, method: "cash", spentOn: today }));
  const month = await d.services.reports.revenue(gymId, { ...range("2026-12-01"), grain: "day" });
  expect(month.estimatedProfit).toBe(before.estimatedProfit - 50000);
  expect(month.estimatedProfit).toBe(month.netRevenue - month.expenses.byCategory.reduce((n, c) => n + c.amount, 0));
  expect(of(month)).toBe(of(before) + 50000);
  await d.signIn("receptionist");
  expect((await d.services.reports.adminOverview(gymId, today)).financial).toBeNull();
  await rejects(d.services.reports.revenue(gymId, { ...range("2026-12-01"), grain: "day" }), "FORBIDDEN");
  await rejects(d.services.reports.planPerformance(gymId, range("2026-12-01")), "FORBIDDEN");
});

it.each(["day", "week", "month"] as const)("splits revenue into %s buckets that add up", async (grain) => {
  const d = demo();
  await d.signIn("owner");
  const r = await d.services.reports.revenue(gymId, { ...range("2026-08-19"), grain });
  expect(r.buckets.reduce((n, b) => n + b.netRevenue, 0)).toBe(r.netRevenue);
  expect(r.buckets.reduce((n, b) => n + Object.values(b.byMethod).reduce((x, y) => x + y, 0), 0)).toBe(r.netRevenue);
  expect(r.netRevenue).toBeGreaterThan(0);
});

it("matches peak hours to the period's sessions and holds churn until its window closes", async () => {
  const d = demo();
  await d.signIn("receptionist");
  const { totals, daily } = await d.services.reports.attendance(gymId, range("2026-11-05"));
  const { cells } = await d.services.reports.peakHours(gymId, range("2026-11-05"));
  expect(cells.reduce((n, c) => n + c.sessions, 0)).toBe(totals.sessions);
  expect(daily.reduce((n, x) => n + x.credits, 0)).toBe(totals.credits);
  const { months, growth } = await d.services.reports.retention(gymId, { months: 12 });
  expect(months.at(-1)).toMatchObject({ month: "2026-12", pending: true, churnRate: null });
  expect(months.at(-3)).toMatchObject({ month: "2026-10", pending: false });
  expect(growth).toHaveLength(12);
});

it("lists today's scans newest first, refused codes included", async () => {
  const d = demo();
  await d.signIn("receptionist");
  const member = (await d.services.members.directory(gymId)).find((m) => m.validity.status === "active")!;
  const uuid = () => crypto.randomUUID() as never;
  const visit = await d.services.attendance.checkIn(gymId, { memberId: member.id, overrideReason: null, deviceId: null, requestId: uuid() });
  d.clock.advance(60_000);
  await d.services.attendance.scan(gymId, { token: ("mh1_" + "x".repeat(43)) as never, deviceId: null, requestId: uuid() });
  d.clock.advance(3_600_000);
  await d.services.attendance.checkOut(gymId, { sessionId: visit.session!.id, source: "manual_staff" });
  const rows = await d.services.attendance.recentScans(gymId, 5);
  expect(rows.map((r) => r.result)).toEqual(["checked_out", "invalid_qr", "checked_in"]);
  expect(rows[1]!.member).toBeNull();
});

it("counts plan members and lapses from the same people as the overview", async () => {
  const d = demo();
  await d.signIn("owner");
  const { members } = await d.services.reports.adminOverview(gymId, today);
  const { plans } = await d.services.reports.planPerformance(gymId, range("2026-01-01"));
  expect(plans.reduce((n, p) => n + p.active, 0)).toBe(members.active);
  for (const p of plans) expect(p.renewed).toBeLessThanOrEqual(p.salesCount);
  const r = await d.services.reports.retention(gymId, { months: 12 });
  expect(r.lapsedReasons.reduce((n, x) => n + x.count, 0)).toBeGreaterThanOrEqual(members.expired);
  expect(r.avgMembershipMonths).toBeGreaterThan(0);
});
