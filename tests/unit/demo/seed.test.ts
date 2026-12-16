import { describe, expect, it } from "vitest";
import { publicGymProfile } from "@/services/fixtures/gym";
import { DEMO_EMAIL_PATTERN, DEMO_PHONE_PATTERN, personas } from "@/services/fixtures/people";
import { demoPlanTerms, publicPlans } from "@/services/fixtures/plans";
import { QR_TOKEN_PATTERN } from "@/services/contracts/attendance";
import { memberProfileSchema } from "@/services/contracts/members";
import { generateDemoData } from "@/services/mock/seed/generate";
import { DEMO_GRACE_DAYS } from "@/services/mock/seed/history";
import { memberValidity, membershipStatus } from "@/services/mock/rules/membership-status";
import { membershipBalance } from "@/services/mock/rules/payments";
import { financialYear } from "@/services/mock/rules/calendar";
import { checkDemoInvariants } from "@/services/mock/store/invariants";
import { base64url, createRng } from "@/services/mock/seed/prng";
import type { IsoDate } from "@/types/primitives";

const today = "2026-12-04" as IsoDate;
const data = generateDemoData(today);

describe("server-safe fixtures (C-49, C-51)", () => {
  it("publish no prices: the website says 'Ask at reception'", () => {
    for (const p of publicPlans) {
      expect(p.price).toBeNull();
      expect(p.isPlaceholder).toBe(true);
      expect(p.highlight).toBe(false);
    }
  });
  it("publish no address, contact details or hours until the owner supplies them (Q-01)", () => {
    expect(publicGymProfile.hours).toEqual([]);
    expect([publicGymProfile.phone, publicGymProfile.email, publicGymProfile.address.line1, publicGymProfile.memberCount]).toEqual([null, null, null, null]);
  });
  it("keep demo prices only in the demo plans", () => {
    expect(Object.keys(demoPlanTerms).sort()).toEqual(publicPlans.map((p) => p.id).sort());
    for (const p of data.plans) expect(p.price, p.name).toBe(demoPlanTerms[p.id].price);
  });
});

describe("seed generator", () => {
  it("is deterministic for a seed and a demo today", () => {
    expect(generateDemoData(today)).toEqual(data);
    expect(generateDemoData(today, 7).members[0].id).not.toBe(data.members[0].id);
  });

  it("creates 40 members with gap-free codes in join order", () => {
    expect(data.members).toHaveLength(40);
    expect(data.counters.member).toBe(40);
    data.members.forEach((m, i) => expect(m.memberCode).toBe(`MH-${String(i + 1).padStart(5, "0")}`));
    const joins = data.members.map((m) => m.joinedOn);
    expect(joins).toEqual([...joins].sort());
    expect(joins.every((d) => d <= today)).toBe(true);
  });

  it("links the member personas to MH-00001 and MH-00002 and the staff personas to their roles", () => {
    for (const p of personas) {
      const user = data.users.find((u) => u.id === p.userId);
      expect(user?.email, p.key).toBe(p.email);
      if (p.memberIndex !== null) {
        expect(data.members[p.memberIndex].userId).toBe(p.userId);
        expect(user?.memberId).toBe(data.members[p.memberIndex].id);
        expect(data.members[p.memberIndex].status).toBe("active");
      }
    }
    expect(data.staff.map((s) => s.role).sort()).toEqual(["owner", "receptionist", "trainer"]);
  });

  it("uses only fictional contact details", () => {
    const phones = [...data.members.flatMap((m) => [m.phone, m.emergencyContact.phone]), ...data.leads.map((l) => l.phone)].filter(Boolean);
    const emails = [...data.members.map((m) => m.email), ...data.users.map((u) => u.email), ...data.leads.map((l) => l.email)].filter(Boolean);
    for (const p of phones) expect(p).toMatch(DEMO_PHONE_PATTERN);
    for (const e of emails) expect(e).toMatch(DEMO_EMAIL_PATTERN);
  });

  it("produces members the contract schema accepts", () => {
    for (const m of data.members) {
      expect(memberProfileSchema.safeParse(m).success, m.memberCode).toBe(true);
    }
  });

  it("gives every member exactly one active QR in the real token format, plus one revoked QR", () => {
    const tokens = data.qrCredentials.map((q) => q.token);
    for (const t of tokens) expect(t).toMatch(QR_TOKEN_PATTERN);
    expect(new Set(tokens).size).toBe(tokens.length);
    for (const m of data.members) expect(data.qrCredentials.filter((q) => q.memberId === m.id && q.isActive)).toHaveLength(1);
    const revoked = data.qrCredentials.filter((q) => !q.isActive);
    expect(revoked).toHaveLength(1);
    expect(revoked[0].revokedAt).not.toBeNull();
  });


  it("records consent only for website leads, and explains lost ones", () => {
    for (const l of data.leads) {
      expect(l.consentAt !== null).toBe(l.source === "website");
      if (l.status === "lost") expect(l.lostReason).toBeTruthy();
    }
  });

  it("stays well under the 1 MB storage budget", () => {
    expect(JSON.stringify(data).length).toBeLessThan(1_000_000);
  });
});

describe("seeded randomness helpers", () => {
  it("encodes base64url without padding", () => {
    expect(base64url([0xfb, 0xff])).toBe("-_8");
    expect(base64url(Array(32).fill(0))).toHaveLength(43);
  });
  it("makes version 4 UUIDs", () => {
    const rng = createRng(1);
    for (let i = 0; i < 20; i++) expect(rng.uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("seed history (F2c, C-52)", () => {
  const grace = data.settings.graceDays;
  const mine = (id: string) => data.memberships.filter((m) => m.memberId === id);

  it("passes every business-rule invariant", () => {
    expect(checkDemoInvariants(data)).toEqual([]);
  });

  it.each([7, 42, 20270401])("passes the invariants for other seeds too (%i)", (seed) => {
    expect(checkDemoInvariants(generateDemoData(today, seed))).toEqual([]);
  });

  it.each(["2027-03-31", "2027-04-15", "2028-02-29"])("passes the invariants for another demo today (%s)", (day) => {
    expect(checkDemoInvariants(generateDemoData(day as IsoDate))).toEqual([]);
  });

  it("uses demo grace days so the grace state can be reviewed", () => {
    expect(grace).toBe(DEMO_GRACE_DAYS);
  });

  it("covers every membership status today", () => {
    const statuses = new Set(data.memberships.map((m) => membershipStatus(m, data.membershipAdjustments, today, grace)));
    expect([...statuses].sort()).toEqual(["active", "cancelled", "expired", "frozen", "grace", "upcoming"]);
  });

  it("covers every payment kind and payment status", () => {
    expect(new Set(data.payments.map((p) => p.kind))).toEqual(new Set(["payment", "refund", "reversal", "waiver"]));
    const statuses = new Set(data.memberships.map((m) => membershipBalance(m, data.payments).paymentStatus));
    expect([...statuses].sort()).toEqual(["overpaid", "paid", "partial", "unpaid"]);
  });

  it("numbers receipts gap-free from 00001 in the financial year of paid_on", () => {
    const receipts = data.payments.flatMap((p) => (p.kind === "payment" || p.kind === "refund" ? [p] : []));
    const fy = financialYear(today);
    const numbers = receipts.filter((p) => p.receiptNumber.includes(`/${fy}/`)).map((p) => p.receiptNumber).sort();
    expect(numbers[0]).toBe(`RCP/${fy}/00001`);
    expect(numbers.at(-1)).toBe(`RCP/${fy}/${String(numbers.length).padStart(5, "0")}`);
    expect(data.counters[`receipt:${fy}`]).toBe(numbers.length);
  });

  it("keeps every payment on or before demo today", () => {
    expect(data.payments.every((p) => p.paidOn <= today)).toBe(true);
    expect(data.sessions.every((s) => s.gymDate < today)).toBe(true);
  });

  it("gives Meera (MH-00001) an active membership with a renewal queued", () => {
    const meera = data.members[0];
    expect(memberValidity(mine(meera.id), data.membershipAdjustments, today, grace).status).toBe("active");
    expect(mine(meera.id).some((m) => m.startDate > today && m.cancelledAt === null)).toBe(true);
  });

  it("puts Rahul (MH-00002) in his grace period", () => {
    expect(memberValidity(mine(data.members[1].id), data.membershipAdjustments, today, grace)).toMatchObject({ status: "grace" });
  });

  it("has attendance with repeat visits, an auto-closed session and a voided one", () => {
    expect(data.sessions.length).toBeGreaterThan(100);
    expect(data.sessions.some((s) => s.status === "auto_closed")).toBe(true);
    expect(data.sessions.filter((s) => s.status === "voided")).toHaveLength(1);
    expect(data.attendanceAdjustments).toHaveLength(1);
    expect(data.dailyCredits.length).toBeLessThan(data.sessions.length);
  });

  it("labels every seeded reason as demo", () => {
    const reasons = [...data.membershipAdjustments.map((a) => a.reason), ...data.payments.flatMap((p) => (p.reason ? [p.reason] : [])), ...data.attendanceAdjustments.map((a) => a.reason)];
    for (const r of reasons) expect(r).toMatch(/\(demo\)/);
  });
});
