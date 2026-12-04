// Type-level privacy checks. `expectTypeOf` assertions are compiled by `pnpm typecheck`; a type
// that gains a forbidden field fails the typecheck (and these tests).

import { describe, expectTypeOf, it } from "vitest";
import type { InsideNow, ScanEvent, ScanMember, ScanOutcome } from "@/types/domain/attendance";
import type { AuditEntry } from "@/types/domain/audit";
import type { Lead } from "@/types/domain/leads";
import type { Member, MemberSearchHit, MemberSelf, MyQr, QrCredentialSummary, StaffMemberDetail, StaffQr } from "@/types/domain/members";
import type { PublicPlan } from "@/types/domain/memberships";
import type { MyPayments, Payment, PaymentForMember } from "@/types/domain/payments";
import type { PublicGymProfile } from "@/types/domain/gym";
import type { Paise, PaymentId, MemberId, QrToken } from "@/types/primitives";

/** True when T (or any member of a union T) has key K. */
type HasKey<T, K extends PropertyKey> = T extends unknown ? (K extends keyof T ? true : false) : never;

describe("member privacy (MEMBER-MANAGEMENT, AUTHORIZATION §3)", () => {
  it("only the staff detail type can carry staff notes", () => {
    expectTypeOf<HasKey<Member, "staffNotes">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<MemberSelf, "staffNotes">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<MemberSearchHit, "staffNotes">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<StaffMemberDetail, "staffNotes">>().toEqualTypeOf<true>();
  });

  it("a member's own view has no staff-only fields", () => {
    expectTypeOf<HasKey<MemberSelf, "isTest">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<MemberSelf, "leadId">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<MemberSelf, "createdBy">>().toEqualTypeOf<false>();
  });

  it("scan cards show no contact details", () => {
    expectTypeOf<HasKey<ScanMember, "phone">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<ScanMember, "email">>().toEqualTypeOf<false>();
  });
});

describe("QR token security (DATABASE-SCHEMA §4)", () => {
  it("only MyQr and StaffQr hold the token", () => {
    expectTypeOf<MyQr["token"]>().toEqualTypeOf<QrToken>();
    expectTypeOf<StaffQr["token"]>().toEqualTypeOf<QrToken>();
    expectTypeOf<HasKey<QrCredentialSummary, "token">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<StaffMemberDetail, "token">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<ScanOutcome, "token">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<ScanEvent, "token">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<InsideNow, "token">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<AuditEntry, "token">>().toEqualTypeOf<false>();
  });

  it("a plain string is not a QR token", () => {
    expectTypeOf<string>().not.toExtend<QrToken>();
  });
});

describe("payment privacy (A-14)", () => {
  it("members never see staff notes or who recorded a payment", () => {
    expectTypeOf<HasKey<Payment, "notes">>().toEqualTypeOf<true>();
    expectTypeOf<HasKey<PaymentForMember, "notes">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<PaymentForMember, "recordedBy">>().toEqualTypeOf<false>();
    expectTypeOf<MyPayments["payments"][number]>().toEqualTypeOf<PaymentForMember>();
  });

  it("keeps the payment kinds as a discriminated union after removing fields", () => {
    expectTypeOf<Extract<PaymentForMember, { kind: "reversal" }>["reversesPaymentId"]>().toEqualTypeOf<PaymentId>();
  });
});

describe("other boundaries", () => {
  it("leads never expose the IP hash", () => expectTypeOf<HasKey<Lead, "ipHash">>().toEqualTypeOf<false>());
  it("public data has no internal identifiers of people", () => {
    expectTypeOf<HasKey<PublicPlan, "gymId">>().toEqualTypeOf<false>();
    expectTypeOf<HasKey<PublicGymProfile, "id">>().toEqualTypeOf<false>();
  });
  it("brands keep IDs and money apart", () => {
    expectTypeOf<MemberId>().not.toExtend<PaymentId>();
    expectTypeOf<number>().not.toExtend<Paise>();
  });
});
