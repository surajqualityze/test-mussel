import { describe, expect, it } from "vitest";
import { PLAN_IDS } from "@/services/fixtures/plans";
import { cashRevenue } from "@/services/mock/rules/revenue";
import type { CreateMemberInput } from "@/services/contracts/members";
import type { IsoDate, MemberId, Paise } from "@/types/primitives";
import { demo, gymId, key, rejects, type Demo } from "./helpers";

const day = (s: string) => s as IsoDate;
const data = (d: Demo) => d.store.getSnapshot().data;

/** A new member with no history, signed in as `persona`. */
async function fresh(persona: "owner" | "receptionist" = "receptionist") {
  const d = demo();
  await d.signIn(persona);
  const m = await d.services.members.create(gymId, { fullName: "Fresh Member", phone: "9000099100", email: null, emergencyContact: {}, idempotencyKey: key() } as unknown as CreateMemberInput);
  return { d, memberId: m.id as MemberId };
}

const sellQuarterly = (d: Demo, memberId: MemberId, extra: Record<string, unknown> = {}) =>
  d.services.memberships.sell(gymId, { memberId, planId: PLAN_IDS.quarterly, startDate: day("2026-12-04"), idempotencyKey: key(), ...extra } as never);

describe("selling and renewing (MEMBERSHIPS)", () => {
  it("previews without writing, then sells with the same numbers", async () => {
    const { d, memberId } = await fresh();
    const before = d.store.getSnapshot().revision;
    const preview = await d.services.memberships.preview(gymId, { memberId, planId: PLAN_IDS.quarterly, startDate: day("2026-12-04"), discount: null });
    expect(preview).toMatchObject({ startDate: "2026-12-04", endDate: "2027-03-03", listPrice: 250_000, finalPrice: 250_000, isBackdated: false });
    expect(d.store.getSnapshot().revision).toBe(before);
    const { membership } = await sellQuarterly(d, memberId);
    expect(membership).toMatchObject({ endDate: preview.endDate, effectiveEndDate: preview.endDate, finalPrice: preview.finalPrice });
  });

  it("renews from the day after the current effective end, whenever it is sold (AC-MSH-02)", async () => {
    const { d, memberId } = await fresh();
    await sellQuarterly(d, memberId);
    const { membership } = await d.services.memberships.renew(gymId, { memberId, planId: PLAN_IDS.monthly, startDate: day("2026-12-20"), idempotencyKey: key() } as never);
    expect(membership).toMatchObject({ startDate: "2027-03-04", endDate: "2027-04-03" });
    expect(membership.renewedFromId).not.toBeNull();
  });

  it("refuses an overlapping sale (AC-MSH-04)", async () => {
    const { d, memberId } = await fresh();
    await sellQuarterly(d, memberId);
    await rejects(sellQuarterly(d, memberId), "MEMBERSHIP_OVERLAP");
  });

  it("records a first payment with the sale, once, on a double submit", async () => {
    const { d, memberId } = await fresh();
    const input = { memberId, planId: PLAN_IDS.quarterly, startDate: day("2026-12-04"), idempotencyKey: key(), initialPayment: { amount: 100_000, method: "cash", paidOn: day("2026-12-04") } };
    const first = await d.services.memberships.sell(gymId, input as never);
    const second = await d.services.memberships.sell(gymId, input as never);
    expect(second).toEqual(first);
    expect(data(d).memberships.filter((m) => m.memberId === memberId)).toHaveLength(1);
    expect(data(d).payments.filter((p) => p.memberId === memberId)).toHaveLength(1);
    expect(first.payment?.receiptNumber).toMatch(/^RCP\/2026-27\/\d{5}$/);
  });

  it.each([
    ["custom discount", (d: Demo, id: MemberId) => sellQuarterly(d, id, { discount: { type: "custom", kind: "percent", value: 10, reason: "Festival offer" } }), "DISCOUNT_FORBIDDEN"],
    ["backdated start", (d: Demo, id: MemberId) => sellQuarterly(d, id, { startDate: day("2026-11-20") }), "START_DATE_BACKDATED"],
  ] as const)("refuses a receptionist's %s (AC-MSH-11, MS-12)", async (_name, act, code) => {
    const { d, memberId } = await fresh();
    await rejects(act(d, memberId), code);
  });

  it("applies a preset discount for a receptionist and a custom one for the owner, rounded half up", async () => {
    const { d, memberId } = await fresh();
    const preset = data(d).planDiscounts[0];
    const { membership } = await d.services.memberships.sell(gymId, { memberId, planId: PLAN_IDS.annual, startDate: day("2026-12-04"), discount: { type: "preset", presetId: preset.id }, idempotencyKey: key() } as never);
    expect(membership).toMatchObject({ listPrice: 800_000, discountAmount: 80_000, finalPrice: 720_000 });
    const o = await fresh("owner");
    const sold = await sellQuarterly(o.d, o.memberId, { discount: { type: "custom", kind: "percent", value: 12.5, reason: "Corporate (demo)" } });
    expect(sold.membership).toMatchObject({ discountAmount: 31_250, finalPrice: 218_750 });
  });
});

describe("freezes, extensions and cancellation", () => {
  it("shifts a queued renewal with a freeze, and back with an early end (AC-MSH-05, C-52)", async () => {
    const { d, memberId } = await fresh();
    const { membership: current } = await sellQuarterly(d, memberId);
    const { membership: next } = await d.services.memberships.renew(gymId, { memberId, planId: PLAN_IDS.monthly, idempotencyKey: key() } as never);
    const frozen = await d.services.memberships.freeze(gymId, { membershipId: current.id, startDate: day("2026-12-10"), endDate: day("2026-12-14"), reason: "Travelling (demo)", overrideLimits: false });
    expect(frozen).toMatchObject({ effectiveEndDate: "2027-03-08", freezeDaysUsed: 5, freezeCountUsed: 1 });
    const queued = () => data(d).memberships.find((m) => m.id === next.id)!;
    expect(queued()).toMatchObject({ startDate: "2027-03-09", effectiveEndDate: "2027-04-08" });
    const freezeId = frozen.adjustments.find((a) => a.kind === "freeze")!.id;
    const ended = await d.services.memberships.endFreezeEarly(gymId, { adjustmentId: freezeId, endOn: day("2026-12-11"), reason: "Back early (demo)" });
    expect(ended).toMatchObject({ effectiveEndDate: "2027-03-05", freezeDaysUsed: 2 });
    expect(queued()).toMatchObject({ startDate: "2027-03-06", effectiveEndDate: "2027-04-05" });
  });

  it("refuses a freeze beyond the plan's limits for the receptionist; the owner may override (AC-MSH-06)", async () => {
    const { d, memberId } = await fresh();
    const { membership } = await sellQuarterly(d, memberId);
    const freeze = { membershipId: membership.id, startDate: day("2026-12-10"), endDate: day("2026-12-19"), reason: "Long trip (demo)", overrideLimits: false };
    const refused = await rejects(d.services.memberships.freeze(gymId, freeze), "FREEZE_LIMIT_EXCEEDED");
    expect(refused.details).toMatchObject({ freezeDaysLeft: 7 });
    await rejects(d.services.memberships.freeze(gymId, { ...freeze, overrideLimits: true }), "FORBIDDEN");
    await d.signIn("owner");
    await expect(d.services.memberships.freeze(gymId, { ...freeze, overrideLimits: true })).resolves.toMatchObject({ freezeDaysUsed: 10 });
  });

  it("lets only the owner backdate a freeze, by up to 7 days (A-04, C-53 D6)", async () => {
    const { d, memberId } = await fresh();
    const { membership } = await d.services.memberships.sell(gymId, { memberId, planId: PLAN_IDS.quarterly, startDate: day("2026-11-30"), idempotencyKey: key() } as never);
    const freeze = { membershipId: membership.id, startDate: day("2026-12-01"), endDate: day("2026-12-03"), reason: "Ill (demo)", overrideLimits: false };
    await rejects(d.services.memberships.freeze(gymId, freeze), "FREEZE_BACKDATED");
    await d.signIn("owner");
    await expect(d.services.memberships.freeze(gymId, freeze)).resolves.toMatchObject({ freezeDaysUsed: 3 });
  });

  it("keeps extend and cancel owner-only; cancelling sets outstanding to 0 (MS-13)", async () => {
    const { d, memberId } = await fresh();
    const { membership } = await sellQuarterly(d, memberId);
    await rejects(d.services.memberships.extend(gymId, { membershipId: membership.id, days: 3, reason: "Goodwill (demo)" }), "FORBIDDEN");
    await rejects(d.services.memberships.cancel(gymId, { membershipId: membership.id, reason: "Moved away" }), "FORBIDDEN");
    await d.signIn("owner");
    await expect(d.services.memberships.extend(gymId, { membershipId: membership.id, days: 3, reason: "Goodwill (demo)" })).resolves.toMatchObject({ effectiveEndDate: "2027-03-06" });
    const cancelled = await d.services.memberships.cancel(gymId, { membershipId: membership.id, reason: "Moved away" });
    expect(cancelled.status).toBe("cancelled");
    const { balances } = await d.services.payments.memberPayments(gymId, memberId);
    expect(balances[0].outstanding).toBe(0);
  });

  it("answers validity for staff or the member themself only", async () => {
    const d = demo();
    await d.signIn("memberA");
    const [meera, rahul] = data(d).members;
    await expect(d.services.memberships.validity(gymId, meera.id, day("2026-12-04"))).resolves.toMatchObject({ status: "active" });
    await rejects(d.services.memberships.validity(gymId, rahul.id, day("2026-12-04")), "FORBIDDEN");
    const mine = await d.services.memberships.myMemberships(gymId);
    expect(mine.every((m) => m.memberId === meera.id)).toBe(true);
    expect(mine.length).toBeGreaterThanOrEqual(2); // active plus the queued renewal
  });

  it("lists memberships expiring soon: the latest one ends in the window (A-12)", async () => {
    const d = demo();
    await d.signIn("receptionist");
    // The seed has no membership ending within the default 7 days, so ask for 30.
    expect(await d.services.memberships.listExpiring(gymId)).toEqual([]);
    const rows = await d.services.memberships.listExpiring(gymId, 30);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.daysLeft).toBeGreaterThanOrEqual(1);
      // DATABASE-SCHEMA: effective end between today and today + N, both included.
      expect(r.daysLeft).toBeLessThanOrEqual(31);
      const later = data(d).memberships.filter((m) => m.memberId === r.memberId && m.cancelledAt === null && m.effectiveEndDate > r.effectiveEndDate);
      expect(later).toEqual([]);
    }
  });
});

describe("payments (OFFLINE-PAYMENTS)", () => {
  async function sold(persona: "owner" | "receptionist" = "receptionist") {
    const f = await fresh(persona);
    const { membership } = await sellQuarterly(f.d, f.memberId);
    return { ...f, membershipId: membership.id };
  }
  const pay = (amount: number, extra: Record<string, unknown> = {}) => ({ amount, method: "cash", paidOn: day("2026-12-04"), idempotencyKey: key(), ...extra });

  it("records part of the price: partial, outstanding shown, the next receipt number (AC-PAY-01)", async () => {
    const { d, membershipId, memberId } = await sold();
    const counter = data(d).counters["receipt:2026-27"] ?? 0;
    const p = await d.services.payments.record(gymId, { membershipId, ...pay(100_000) } as never);
    expect(p.receiptNumber).toBe(`RCP/2026-27/${String(counter + 1).padStart(5, "0")}`);
    const { balances } = await d.services.payments.memberPayments(gymId, memberId);
    expect(balances[0]).toMatchObject({ paid: 100_000, outstanding: 150_000, paymentStatus: "partial" });
    const receipt = await d.services.payments.receipt(gymId, p.id);
    expect(receipt).toMatchObject({ amountInWords: "Rupees One Thousand Only", isVoid: false, balanceAfter: { outstanding: 150_000, paymentStatus: "partial" } });
  });

  it("refuses an overpayment for the receptionist; the owner needs a reason (AC-PAY-02, C-53 D5)", async () => {
    const { d, membershipId } = await sold();
    await d.services.payments.record(gymId, { membershipId, ...pay(100_000) } as never);
    const refused = await rejects(d.services.payments.record(gymId, { membershipId, ...pay(200_000) } as never), "AMOUNT_EXCEEDS_OUTSTANDING");
    expect(refused.details).toEqual({ outstanding: 150_000 });
    await d.signIn("owner");
    await rejects(d.services.payments.record(gymId, { membershipId, ...pay(200_000) } as never), "REASON_REQUIRED");
    const over = await d.services.payments.record(gymId, { membershipId, ...pay(200_000, { overpayReason: "Paid ahead for a friend (demo)" }) } as never);
    expect(over.reason).toBe("Paid ahead for a friend (demo)");
  });

  it("checks payment dates: no future, owner-only beyond 7 days back (PY-6)", async () => {
    const { d, membershipId } = await sold();
    await rejects(d.services.payments.record(gymId, { membershipId, ...pay(50_000, { paidOn: "2026-12-05" }) } as never), "PAID_ON_FUTURE");
    await rejects(d.services.payments.record(gymId, { membershipId, ...pay(50_000, { paidOn: "2026-11-20" }) } as never), "PAID_ON_BACKDATED");
  });

  it("replays a double-clicked Record and refuses the key with another amount (AC-PAY-09, C-52)", async () => {
    const { d, membershipId } = await sold();
    const input = { membershipId, ...pay(50_000) };
    const a = await d.services.payments.record(gymId, input as never);
    const b = await d.services.payments.record(gymId, input as never);
    expect(b).toEqual(a);
    expect(data(d).payments.filter((p) => p.membershipId === membershipId)).toHaveLength(1);
    await rejects(d.services.payments.record(gymId, { ...input, amount: 60_000 } as never), "IDEMPOTENCY_KEY_REUSED");
  });

  it("fixes a wrong amount by reversal and re-entry; the reversed receipt reprints VOID (AC-PAY-04)", async () => {
    const { d, membershipId, memberId } = await sold("owner");
    const wrong = await d.services.payments.record(gymId, { membershipId, ...pay(150_000) } as never);
    await d.services.payments.reverse(gymId, { paymentId: wrong.id, reason: "Wrong amount (demo)", idempotencyKey: key() });
    await rejects(d.services.payments.reverse(gymId, { paymentId: wrong.id, reason: "Again (demo)", idempotencyKey: key() }), "ALREADY_REVERSED");
    await d.services.payments.record(gymId, { membershipId, ...pay(100_000) } as never);
    const { balances } = await d.services.payments.memberPayments(gymId, memberId);
    expect(balances[0]).toMatchObject({ paid: 100_000, outstanding: 150_000 });
    expect((await d.services.payments.receipt(gymId, wrong.id)).isVoid).toBe(true);
    expect(cashRevenue(data(d).payments.filter((p) => p.membershipId === membershipId), day("2026-12-01"), day("2026-12-31")).net).toBe(100_000);
  });

  it("refund lowers revenue; a waiver lowers outstanding but not revenue (AC-PAY-05); both owner-only", async () => {
    const { d, membershipId, memberId } = await sold();
    await d.services.payments.record(gymId, { membershipId, ...pay(150_000) } as never);
    await rejects(d.services.payments.refund(gymId, { membershipId, ...pay(20_000, { reason: "Overcharged (demo)" }) } as never), "FORBIDDEN");
    await d.signIn("owner");
    await d.services.payments.refund(gymId, { membershipId, ...pay(20_000, { reason: "Overcharged (demo)" }) } as never);
    await rejects(d.services.payments.refund(gymId, { membershipId, ...pay(200_000, { reason: "Too much (demo)" }) } as never), "REFUND_EXCEEDS_NET_PAID");
    const ledger = () => data(d).payments.filter((p) => p.membershipId === membershipId);
    expect(cashRevenue(ledger(), day("2026-12-01"), day("2026-12-31")).net).toBe(130_000);
    await d.services.payments.waive(gymId, { membershipId, amount: 20_000 as Paise, reason: "Loyalty (demo)", idempotencyKey: key() });
    expect(cashRevenue(ledger(), day("2026-12-01"), day("2026-12-31")).net).toBe(130_000);
    const { balances } = await d.services.payments.memberPayments(gymId, memberId);
    expect(balances[0]).toMatchObject({ outstanding: 100_000, waived: 20_000 });
    await rejects(d.services.payments.waive(gymId, { membershipId, amount: 200_000 as Paise, reason: "Too much (demo)", idempotencyKey: key() }), "WAIVER_EXCEEDS_OUTSTANDING");
  });

  it("dates a waiver with the gym-local date from the demo clock, not UTC or the machine's zone", async () => {
    const { d, membershipId } = await sold("owner");
    const waive = () => d.services.payments.waive(gymId, { membershipId, amount: 1_000 as Paise, reason: "Goodwill (demo)", idempotencyKey: key() });
    // 23:59:59 IST on Friday 4 December is still 4 December at the gym (UTC is 18:29:59).
    d.clock.set("2026-12-04T18:29:59Z");
    await d.signIn("owner");
    expect((await waive()).paidOn).toBe("2026-12-04");
    // One second later it is 5 December in Kolkata, though UTC is still 4 December.
    d.clock.set("2026-12-04T18:30:00Z");
    expect((await waive()).paidOn).toBe("2026-12-05");
  });

  it("starts receipts at 00001 in a new financial year (PY-7)", async () => {
    const { d, membershipId } = await sold("owner");
    d.clock.set("2027-04-01T05:00:00Z");
    await d.signIn("owner"); // the earlier session idled out on the demo clock
    const march = await d.services.payments.record(gymId, { membershipId, ...pay(10_000, { paidOn: "2027-03-31" }) } as never);
    const april = await d.services.payments.record(gymId, { membershipId, ...pay(10_000, { paidOn: "2027-04-01" }) } as never);
    expect(march.receiptNumber).toMatch(/^RCP\/2026-27\//);
    expect(april.receiptNumber).toBe("RCP/2027-28/00001");
  });

  it("shows members their own payments without notes or staff identities (A-14, AC-PAY-07)", async () => {
    const d = demo();
    await d.signIn("memberA");
    const mine = await d.services.payments.myPayments(gymId);
    expect(mine.payments.length).toBeGreaterThan(0);
    for (const p of mine.payments) {
      expect(p).not.toHaveProperty("notes");
      expect(p).not.toHaveProperty("recordedBy");
    }
    await rejects(d.services.payments.memberPayments(gymId, data(d).members[0].id), "FORBIDDEN");
    const own = mine.payments.find((p) => p.kind === "payment")!;
    await expect(d.services.payments.receipt(gymId, own.id)).resolves.toMatchObject({ paymentId: own.id });
    const others = data(d).payments.find((p) => p.memberId !== data(d).members[0].id && p.kind === "payment")!;
    await rejects(d.services.payments.receipt(gymId, others.id), "FORBIDDEN");
  });
});
