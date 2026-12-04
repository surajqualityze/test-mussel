// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Stored rows → contract types, applying the privacy rules (MM-6, A-14, DATABASE-SCHEMA §4):
// staff notes leave only through `StaffMemberDetail` with the permission, QR tokens only through
// `MyQr`/`StaffQr`, payment notes and `recordedBy` never reach members. Every result is a copy,
// so a screen can't change the store by mutating what it was given.

import type { ScanMember } from "@/types/domain/attendance";
import type { Member, MemberSelf, QrCredentialSummary } from "@/types/domain/members";
import type { Membership, MembershipView, MemberValidity } from "@/types/domain/memberships";
import type { MembershipBalance, Payment, PaymentForMember } from "@/types/domain/payments";
import type { IsoDate, MemberId } from "@/types/primitives";
import { freezeUsage, memberValidity, membershipStatus } from "../rules/membership-status";
import { membershipBalance } from "../rules/payments";
import type { DemoData, MemberRecord, QrCredentialRecord } from "../store/records";
import { fail } from "../rules/fail";
import { copy } from "./context";

export function toMember(record: MemberRecord): Member {
  const { staffNotes: _notes, ...member } = record;
  void _notes;
  return copy(member);
}

export function toMemberSelf(m: MemberRecord): MemberSelf {
  return copy({
    id: m.id,
    gymId: m.gymId,
    memberCode: m.memberCode,
    fullName: m.fullName,
    // An anonymised member has no sign-in (MM-7), so a self view always has a phone.
    phone: m.phone ?? fail("NOT_FOUND"),
    email: m.email,
    dateOfBirth: m.dateOfBirth,
    gender: m.gender,
    emergencyContact: m.emergencyContact,
    photoPath: m.photoPath,
    status: m.status,
    joinedOn: m.joinedOn,
    notificationPrefs: m.notificationPrefs,
  });
}

/** The identity on a scan card: no phone, email or QR token. */
export const toScanMember = (m: MemberRecord): ScanMember => ({ id: m.id, code: m.memberCode, name: m.fullName, photoUrl: m.photoPath });

export function toQrSummary(q: QrCredentialRecord): QrCredentialSummary {
  return { id: q.id, memberId: q.memberId, isActive: q.isActive, createdAt: q.createdAt, revokedAt: q.revokedAt, revokeReason: q.revokeReason };
}

export function toPaymentForMember(p: Payment): PaymentForMember {
  const { notes: _n, recordedBy: _r, ...rest } = p;
  void _n;
  void _r;
  return copy(rest) as PaymentForMember;
}

export const membershipsOf = (d: DemoData, memberId: MemberId | string) => d.memberships.filter((m) => m.memberId === memberId);
export const adjustmentsOf = (d: DemoData, memberships: readonly Membership[]) => {
  const ids = new Set(memberships.map((m) => m.id as string));
  return d.membershipAdjustments.filter((a) => ids.has(a.membershipId));
};

/** `member_validity(member, on)` with the current grace setting (GS-4: never snapshotted). */
export function validityOf(d: DemoData, memberId: MemberId | string, on: IsoDate): MemberValidity {
  const own = membershipsOf(d, memberId);
  return memberValidity(own, adjustmentsOf(d, own), on, d.settings.graceDays);
}

export function toMembershipView(d: DemoData, m: Membership, on: IsoDate): MembershipView {
  const adjustments = d.membershipAdjustments.filter((a) => a.membershipId === m.id).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const used = freezeUsage(m, adjustments);
  return copy({
    ...m,
    status: membershipStatus(m, adjustments, on, d.settings.graceDays),
    adjustments,
    freezeDaysUsed: used.daysUsed,
    freezeCountUsed: used.countUsed,
  });
}

/** Newest first, as the member's Memberships tab shows them. */
export function membershipViews(d: DemoData, memberId: MemberId | string, on: IsoDate): MembershipView[] {
  return membershipsOf(d, memberId)
    .sort((a, b) => (a.startDate === b.startDate ? Date.parse(b.createdAt) - Date.parse(a.createdAt) : a.startDate < b.startDate ? 1 : -1))
    .map((m) => toMembershipView(d, m, on));
}

export function balancesOf(d: DemoData, memberId: MemberId | string): MembershipBalance[] {
  return membershipsOf(d, memberId).map((m) => membershipBalance(m, d.payments));
}

/** Outstanding across the member's memberships (cancelled ones count 0, MS-13). */
export const outstandingOf = (d: DemoData, memberId: MemberId | string) => balancesOf(d, memberId).reduce((s, b) => s + b.outstanding, 0);

/** Newest first. */
export const paymentsOf = (d: DemoData, memberId: MemberId | string) =>
  d.payments.filter((p) => p.memberId === memberId).sort((a, b) => (a.paidOn === b.paidOn ? Date.parse(b.createdAt) - Date.parse(a.createdAt) : a.paidOn < b.paidOn ? 1 : -1));

/** Offset paging with an opaque cursor (FRONTEND-DATA-STRATEGY §3). */
export function paginate<T>(items: readonly T[], page: { cursor: string | null; limit: number }) {
  const start = page.cursor ? Math.max(Number.parseInt(page.cursor, 10) || 0, 0) : 0;
  const slice = items.slice(start, start + page.limit);
  const next = start + page.limit;
  return { items: slice, nextCursor: next < items.length ? String(next) : null };
}
