// One cross-service journey through the demo services (F2d, C-53): the pieces work together
// the way the staff app and member portal will call them.

import { describe, expect, it } from "vitest";
import { PLAN_IDS } from "@/services/fixtures/plans";
import type { CreateMemberInput } from "@/services/contracts/members";
import type { IsoDate, MemberId, Paise } from "@/types/primitives";
import { demo, gymId, key, rejects } from "../unit/services/helpers";

const today = "2026-12-04" as IsoDate;

describe("owner → desk → member journey", () => {
  it("sells with a part payment, scans in and out, refuses a desk refund, and keeps members to their own data", async () => {
    const d = demo();

    // 1. The owner signs in and sells a quarterly plan with a part payment.
    await d.signIn("owner");
    const member = await d.services.members.create(gymId, { fullName: "Journey Member", phone: "9000088001", email: null, emergencyContact: {}, idempotencyKey: key() } as unknown as CreateMemberInput);
    const sale = await d.services.memberships.sell(gymId, {
      memberId: member.id,
      planId: PLAN_IDS.quarterly,
      startDate: today,
      initialPayment: { amount: 100_000, method: "upi", reference: "UPI-DEMO-1", paidOn: today },
      idempotencyKey: key(),
    } as never);
    expect(sale.payment).toMatchObject({ amount: 100_000 });
    const { balances } = await d.services.payments.memberPayments(gymId, member.id as MemberId);
    expect(balances[0]).toMatchObject({ membershipId: sale.membership.id, paid: 100_000, outstanding: 150_000, paymentStatus: "partial" });

    // 2. The member is scanned in (with the balance warning), then checked out.
    const token = d.store.getSnapshot().data.qrCredentials.find((q) => q.memberId === member.id && q.isActive)!.token;
    const scan = await d.services.attendance.scan(gymId, { token, requestId: key() } as never);
    expect(scan).toMatchObject({ result: "checked_in", creditCreated: true, paymentWarning: { outstanding: 150_000 } });
    expect((await d.services.attendance.currentlyInside(gymId)).some((r) => r.member.id === member.id)).toBe(true);
    d.clock.advance(60 * 60 * 1000);
    const out = await d.services.attendance.checkOut(gymId, { sessionId: scan.session!.id, source: "scanner_staff" });
    expect(out).toMatchObject({ status: "completed", durationSeconds: 3600 });

    // 3. The receptionist can't refund (owner-only, PERMISSIONS-MATRIX).
    await d.signIn("receptionist");
    await rejects(
      d.services.payments.refund(gymId, { membershipId: sale.membership.id, amount: 10_000 as Paise, method: "cash", paidOn: today, reason: "Asked for money back (demo)", idempotencyKey: key() } as never),
      "FORBIDDEN",
    );

    // 4. Member A sees only their own data and can't reach staff reads.
    await d.signIn("memberA");
    const session = await d.services.auth.getSession();
    expect(session?.memberId).not.toBeNull();
    const me = await d.services.members.me(gymId);
    expect(me.id).toBe(session!.memberId);
    const mine = await d.services.payments.myPayments(gymId);
    expect(JSON.stringify(mine)).not.toContain(member.id);
    expect(JSON.stringify(mine)).not.toContain("recordedBy");
    const visits = await d.services.attendance.listSessions(gymId, { from: "2026-11-01" as IsoDate, to: today, memberId: session!.memberId! } as never, { limit: 100 });
    expect(visits.items.every((v) => v.member.id === session!.memberId)).toBe(true);
    await rejects(d.services.members.detail(gymId, member.id as MemberId), "FORBIDDEN");
    await rejects(d.services.payments.memberPayments(gymId, member.id as MemberId), "FORBIDDEN");
    await rejects(d.services.attendance.listSessions(gymId, { from: today, to: today, memberId: member.id as MemberId } as never, {}), "FORBIDDEN");
    expect(await d.services.permissions.myPermissions(gymId)).toEqual([]);
  });
});
