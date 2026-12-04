import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { addDays, daysBetween, isIsoDate } from "@/lib/iso-date";
import { formatPaise, parseRupees } from "@/lib/money";
import type { IsoDate, MemberCode } from "@/types/primitives";
import { emailSchema, indianMobileSchema, normalisePhone, optionalEmailSchema, paiseSchema, phoneSchema, reasonSchema } from "@/services/contracts/common";
import { acceptInviteSchema, signInSchema } from "@/services/contracts/auth";
import { dayHoursSchema, gymProfileSchema, gymSettingsPatchSchema, weekHoursSchema } from "@/services/contracts/gym";
import { createMemberSchema, updateSelfSchema, withPastDateOfBirth } from "@/services/contracts/members";
import { planSchema } from "@/services/contracts/plans";
import {
  cancelMembershipFormSchema,
  discountInputSchema,
  extendMembershipSchema,
  freezeMembershipSchema,
  sellMembershipSchema,
  startWithin90Days,
} from "@/services/contracts/memberships";
import { paidOnNotInFuture, recordPaymentSchema, recordRefundSchema } from "@/services/contracts/payments";
import { attendanceCorrectionSchema, checkOutSchema, correctionDateWindow, scanSchema } from "@/services/contracts/attendance";
import { leadSubmissionSchema } from "@/services/contracts/leads";
import { expenseSchema, spentOnWindow } from "@/services/contracts/expenses";
import { setLogSchema } from "@/services/contracts/workouts";
import { bodyMetricProblem } from "@/services/contracts/progress";
import { announcementSchema } from "@/services/contracts/notifications";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const today = "2026-12-04" as IsoDate;
const TOKEN = `mh1_${"A".repeat(43)}`;

const fails = (schema: z.ZodType, value: unknown, path?: string) => {
  const r = schema.safeParse(value);
  expect(r.success, JSON.stringify(value)).toBe(false);
  if (path && !r.success) expect(r.error.issues.map((i) => i.path.join("."))).toContain(path);
};

describe("dates and money helpers", () => {
  it.each(["2026-02-28", "2028-02-29", "2026-12-31"])("%s is a date", (d) => expect(isIsoDate(d)).toBe(true));
  it.each(["2026-02-29", "2026-13-01", "2026-1-01", "04-12-2026", ""])("%s is not", (d) => expect(isIsoDate(d)).toBe(false));
  it("adds days across months and leap years", () => {
    expect(addDays("2028-02-28" as IsoDate, 1)).toBe("2028-02-29");
    expect(addDays(today, 90)).toBe("2027-03-04");
    expect(addDays(today, -90)).toBe("2026-09-05");
    expect(daysBetween(today, "2027-12-04" as IsoDate)).toBe(365);
  });
  it.each([
    ["1500", 150_000],
    ["1,500.5", 150_050],
    ["₹ 0.01", 1],
    ["1500.10", 150_010],
    ["12abc", null],
    ["1.234", null],
    ["-5", null],
  ])("parses %s rupees", (text, paise) => expect(parseRupees(text)).toBe(paise));
  it("formats paise in Indian numbering", () => {
    expect(formatPaise(12_000_000)).toBe("₹1,20,000");
    expect(formatPaise(150_050)).toBe("₹1,500.50");
  });
});

describe("people (MEMBER-MANAGEMENT §8, LEADS §8, AUTHENTICATION §8)", () => {
  it.each([
    ["98765 43210", "+919876543210"],
    ["098765-43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["+44 20 7946 0958", "+442079460958"],
  ])("normalises %s", (raw, e164) => expect(normalisePhone(raw)).toBe(e164));
  it.each(["12345", "5876543210", "+91 58765 43210", "+0123456789", "phone"])("rejects %s", (raw) => fails(phoneSchema, raw));
  it("lead phones are Indian mobiles only", () => {
    expect(indianMobileSchema.parse("9000000001")).toBe("+919000000001");
    fails(indianMobileSchema, "+442079460958");
  });
  it("emails are trimmed, lower-cased, ≤ 254 and optional where allowed", () => {
    expect(emailSchema.parse("  Asha@Example.COM ")).toBe("asha@example.com");
    fails(emailSchema, `${"a".repeat(250)}@example.com`);
    expect(optionalEmailSchema.parse("")).toBeNull();
  });
  it("reasons are 5–300 characters after trimming", () => {
    fails(reasonSchema(), "   ok   ");
    fails(reasonSchema(), "x".repeat(301));
    expect(reasonSchema().parse("  Paying today ")).toBe("Paying today");
  });
  it("new passwords are 10–72 and must match", () => {
    fails(acceptInviteSchema, { token: "t", password: "short", confirmPassword: "short" }, "password");
    fails(acceptInviteSchema, { token: "t", password: "long enough 1", confirmPassword: "different 12" }, "confirmPassword");
    expect(signInSchema.safeParse({ email: "a@example.com", password: "x" }).success).toBe(true);
  });
});

const member = {
  fullName: " Asha Rao ",
  phone: "90000 00001",
  email: "",
  dateOfBirth: "1990-05-01",
  gender: "female",
  emergencyContact: { name: "", phone: "" },
  address: null,
  staffNotes: "",
  idempotencyKey: id(1),
};

describe("members", () => {
  it("normalises a new member", () => {
    expect(createMemberSchema.parse(member)).toMatchObject({
      fullName: "Asha Rao",
      phone: "+919000000001",
      email: null,
      emergencyContact: { name: null, phone: null },
      staffNotes: null,
      healthConsent: false,
    });
  });
  it.each([
    [{ ...member, fullName: "A" }, "fullName"],
    [{ ...member, fullName: "x".repeat(121) }, "fullName"],
    [{ ...member, dateOfBirth: "1919-12-31" }, "dateOfBirth"],
    [{ ...member, gender: "other" }, "gender"],
    [{ ...member, idempotencyKey: "abc" }, "idempotencyKey"],
  ])("rejects %#", (value, path) => fails(createMemberSchema, value, path));
  it("rejects a date of birth that isn't in the past", () => {
    fails(withPastDateOfBirth(createMemberSchema, today), { ...member, dateOfBirth: today }, "dateOfBirth");
  });
  it("lets members change only phone and emergency contact (FORBIDDEN_FIELD)", () => {
    expect(updateSelfSchema.safeParse({ phone: "9000000002" }).success).toBe(true);
    fails(updateSelfSchema, { fullName: "New name" });
    fails(updateSelfSchema, { staffNotes: "x" });
  });
});

describe("gym settings (GYM-SETTINGS §8)", () => {
  it.each([
    [{ graceDays: 61 }],
    [{ duplicateScanSeconds: 9 }],
    [{ duplicateScanSeconds: 601 }],
    [{ checkinEarlyMinutes: 121 }],
  ])("rejects %o", (patch) => fails(gymSettingsPatchSchema, patch));
  it("accepts a partial patch", () => expect(gymSettingsPatchSchema.parse({ graceDays: 3 })).toEqual({ graceDays: 3 }));
  it("needs closing after opening, same day, in 15-minute steps (C-04)", () => {
    fails(dayHoursSchema, { isClosed: false, opensAt: "22:00", closesAt: "06:00" }, "closesAt");
    fails(dayHoursSchema, { isClosed: false, opensAt: "06:10", closesAt: "22:00" }, "opensAt");
    expect(dayHoursSchema.safeParse({ isClosed: true }).success).toBe(true);
  });
  it("needs all seven weekdays once", () => {
    const week = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, isClosed: false, opensAt: "06:00", closesAt: "22:00" }));
    expect(weekHoursSchema.safeParse(week).success).toBe(true);
    fails(weekHoursSchema, [...week.slice(0, 6), { ...week[0] }]);
  });
  it("checks PIN, coordinates and https links", () => {
    const base = { name: "Mussel Hub", address: {}, latitude: null, longitude: null, phone: "", whatsapp: "", email: "" };
    expect(gymProfileSchema.safeParse(base).success).toBe(true);
    fails(gymProfileSchema, { ...base, address: { postalCode: "12345" } }, "address.postalCode");
    fails(gymProfileSchema, { ...base, latitude: 91 }, "latitude");
    fails(gymProfileSchema, { ...base, instagramUrl: "http://instagram.com/x" }, "instagramUrl");
  });
});

describe("plans and memberships (MEMBERSHIPS §8, MS-10, MS-12)", () => {
  const plan = { name: "Quarterly", durationUnit: "month", durationValue: 3, price: null, maxFreezeDays: 0, maxFreezeCount: 0, isPublic: true, highlight: false, features: [], sortOrder: 1 };
  it("allows an unpriced plan (it just can't be sold, MS-11)", () => expect(planSchema.safeParse(plan).success).toBe(true));
  it("rejects fractional paise prices", () => fails(planSchema, { ...plan, price: 100.5 }, "price"));

  it("discounts: preset, or custom with a 5–200 character reason and percent ≤ 100", () => {
    expect(discountInputSchema.safeParse({ type: "preset", presetId: id(2) }).success).toBe(true);
    expect(discountInputSchema.safeParse({ type: "custom", kind: "amount", value: 50_000, reason: "Owner's friend" }).success).toBe(true);
    fails(discountInputSchema, { type: "custom", kind: "percent", value: 101, reason: "Too generous" }, "value");
    fails(discountInputSchema, { type: "custom", kind: "percent", value: 10, reason: "no" }, "reason");
    fails(discountInputSchema, { type: "custom", kind: "percent", value: 10, reason: "x".repeat(201) }, "reason");
  });

  const sale = { memberId: id(3), planId: id(4), startDate: "2026-12-04", discount: null, initialPayment: null, idempotencyKey: id(5) };
  it("a start date may be up to 90 days ahead", () => {
    const s = startWithin90Days(sellMembershipSchema, today);
    expect(s.safeParse({ ...sale, startDate: "2027-03-04" }).success).toBe(true);
    fails(s, { ...sale, startDate: "2027-03-05" }, "startDate");
  });
  it("a sale's first payment follows the payment rules", () => {
    fails(sellMembershipSchema, { ...sale, initialPayment: { amount: 100_000, method: "upi", paidOn: today } }, "initialPayment.reference");
  });
  it("freeze end ≥ start; extend 1–365", () => {
    fails(freezeMembershipSchema, { membershipId: id(6), startDate: "2026-12-10", endDate: "2026-12-09", reason: "Travelling" }, "endDate");
    expect(freezeMembershipSchema.safeParse({ membershipId: id(6), startDate: "2026-12-10", endDate: "2026-12-10", reason: "Travelling" }).success).toBe(true);
    fails(extendMembershipSchema, { membershipId: id(6), days: 0, reason: "Gym closed" }, "days");
    fails(extendMembershipSchema, { membershipId: id(6), days: 366, reason: "Gym closed" }, "days");
  });
  it("cancelling needs a 5–300 reason and the member code typed back", () => {
    const s = cancelMembershipFormSchema("MH-00042" as MemberCode);
    expect(s.safeParse({ membershipId: id(6), reason: "Moved away", confirmCode: "mh-00042" }).success).toBe(true);
    fails(s, { membershipId: id(6), reason: "Moved away", confirmCode: "MH-00041" }, "confirmCode");
  });
});

describe("payments (OFFLINE-PAYMENTS §8)", () => {
  const pay = { membershipId: id(7), idempotencyKey: id(8), amount: 150_000, method: "cash", paidOn: today, reference: "", notes: "" };
  it("accepts cash without a reference", () => expect(recordPaymentSchema.parse(pay)).toMatchObject({ reference: null, notes: null }));
  it.each([
    [{ ...pay, amount: 0 }, "amount"],
    [{ ...pay, amount: 100_000_001 }, "amount"],
    [{ ...pay, amount: 1500.5 }, "amount"],
    [{ ...pay, method: "card" }, "method"],
    [{ ...pay, method: "upi" }, "reference"],
    [{ ...pay, method: "bank_transfer", reference: "12345" }, "reference"],
    [{ ...pay, reference: "UTR#123456" }, "reference"],
    [{ ...pay, notes: "x".repeat(501) }, "notes"],
  ])("rejects %#", (value, path) => fails(recordPaymentSchema, value, path));
  it("accepts the ₹10,00,000 ceiling exactly", () => expect(paiseSchema(1_000_000).safeParse(100_000_000).success).toBe(true));
  it("rejects a future payment date (PAID_ON_FUTURE)", () => {
    fails(paidOnNotInFuture(recordPaymentSchema, today), { ...pay, paidOn: "2026-12-05" }, "paidOn");
  });
  it("refunds need a reason", () => fails(recordRefundSchema, { ...pay, reason: "" }, "reason"));
});

describe("attendance (QR-ATTENDANCE §8)", () => {
  it("accepts a real-format token and rejects anything else", () => {
    expect(scanSchema.safeParse({ token: TOKEN, requestId: id(9) }).success).toBe(true);
    for (const token of [`mh1_${"A".repeat(42)}`, `mh2_${"A".repeat(43)}`, `mh1_${"A".repeat(42)}+`, "https://example.com"]) {
      fails(scanSchema, { token, requestId: id(9) }, "token");
    }
  });
  it("clients can only check out as staff (C-25)", () => fails(checkOutSchema, { sessionId: id(10), source: "system_auto" }, "source"));
  it("corrections need a reason and ordered times", () => {
    const add = { kind: "add_session", memberId: id(11), gymDate: today, checkInAt: "2026-12-04T07:00:00+05:30", checkOutAt: "2026-12-04T06:00:00+05:30" };
    fails(attendanceCorrectionSchema, { reason: "Scanner was down", change: add }, "change.checkOutAt");
    fails(attendanceCorrectionSchema, { reason: "", change: { kind: "void", sessionId: id(10) } }, "reason");
    expect(attendanceCorrectionSchema.safeParse({ reason: "Scanner was down", change: { ...add, checkOutAt: null } }).success).toBe(true);
  });
  it("correction dates: ≤ today and > today − 90", () => {
    expect(correctionDateWindow(today, today)).toBe(true);
    expect(correctionDateWindow("2026-09-06" as IsoDate, today)).toBe(true);
    expect(correctionDateWindow("2026-09-05" as IsoDate, today)).toBe(false);
    expect(correctionDateWindow("2026-12-05" as IsoDate, today)).toBe(false);
  });
});

describe("leads (LEADS-AND-ENQUIRIES §8, LD-2)", () => {
  const lead = { gymSlug: "mussel-hub", type: "enquiry", fullName: "Ravi", phone: "+91 90000 00002", consent: true };
  it("accepts a minimal enquiry", () => expect(leadSubmissionSchema.parse(lead)).toMatchObject({ phone: "+919000000002", email: null, message: null }));
  it.each([
    [{ ...lead, consent: false }, "consent"],
    [{ ...lead, fullName: "R" }, "fullName"],
    [{ ...lead, fullName: "x".repeat(81) }, "fullName"],
    [{ ...lead, message: "x".repeat(1001) }, "message"],
    [{ ...lead, preferredTime: "Night" }, "preferredTime"],
    [{ ...lead, website: "spam.example" }, "website"],
  ])("rejects %#", (value, path) => fails(leadSubmissionSchema, value, path));
});

describe("contract-only schemas", () => {
  it("expenses: ≤ ₹1,00,00,000, dated within 400 days", () => {
    const e = { categoryId: id(12), amount: 1_000_000_000, spentOn: today, method: "upi" };
    expect(expenseSchema.safeParse(e).success).toBe(true);
    fails(expenseSchema, { ...e, amount: 1_000_000_001 }, "amount");
    fails(spentOnWindow(expenseSchema, today), { ...e, spentOn: "2025-10-29" }, "spentOn");
  });
  it("set logs: weight in 0.25 kg steps, RPE in 0.5 steps, reps ≤ 200", () => {
    const set = { clientId: id(13), setNumber: 1, weightKg: 62.25, reps: 8, durationSeconds: null, distanceM: null, rpe: 7.5, completed: true };
    expect(setLogSchema.safeParse(set).success).toBe(true);
    fails(setLogSchema, { ...set, weightKg: 62.3 }, "weightKg");
    fails(setLogSchema, { ...set, rpe: 7.25 }, "rpe");
    fails(setLogSchema, { ...set, reps: 201 }, "reps");
  });
  it("body metrics use the ranges for their unit", () => {
    const ctx = { today, earliest: "2025-01-01" as IsoDate };
    expect(bodyMetricProblem({ value: 19, measuredOn: today }, "kg", ctx)?.path).toBe("value");
    expect(bodyMetricProblem({ value: 71, measuredOn: today }, "%", ctx)?.path).toBe("value");
    expect(bodyMetricProblem({ value: 80, measuredOn: "2026-12-05" as IsoDate }, "kg", ctx)?.path).toBe("measuredOn");
    expect(bodyMetricProblem({ value: 80, measuredOn: today }, "kg", ctx)).toBeNull();
  });
  it("announcements: title 3–80, expiry after publish", () => {
    const a = { title: "Diwali hours", body: "Closed on the 1st.", audience: "everyone", publishAt: "2026-12-04T10:00:00+05:30", expiresAt: null };
    expect(announcementSchema.safeParse(a).success).toBe(true);
    fails(announcementSchema, { ...a, title: "Hi" }, "title");
    fails(announcementSchema, { ...a, expiresAt: "2026-12-04T09:00:00+05:30" }, "expiresAt");
  });
});

// Every boundary (form, data layer, demo service, server action) parses the same input, so a
// parsed value must parse to itself.
describe("schemas are idempotent", () => {
  const cases: [string, z.ZodType, unknown][] = [
    ["createMember", createMemberSchema, member],
    ["recordPayment", recordPaymentSchema, { membershipId: id(7), idempotencyKey: id(8), amount: 150_000, method: "upi", paidOn: today, reference: " UTR 123456 ", notes: " " }],
    ["sellMembership", sellMembershipSchema, { memberId: id(3), planId: id(4), startDate: today, idempotencyKey: id(5), discount: { type: "custom", kind: "percent", value: 10, reason: " Festival offer " } }],
    ["leadSubmission", leadSubmissionSchema, { gymSlug: "mussel-hub", type: "free_trial", fullName: " Ravi ", phone: "9000000002", email: " R@Example.com ", consent: true }],
    ["gymProfile", gymProfileSchema, { name: "Mussel Hub", address: { postalCode: "" }, latitude: 12.97, longitude: 77.59, phone: "9000000003", whatsapp: null, email: null }],
    ["attendanceCorrection", attendanceCorrectionSchema, { reason: " Missed scan ", change: { kind: "close", sessionId: id(10), checkOutAt: "2026-12-04T20:00:00+05:30" } }],
  ];
  it.each(cases)("%s", (_name, schema, input) => {
    const once = schema.parse(input);
    expect(schema.parse(once)).toEqual(once);
  });
});
