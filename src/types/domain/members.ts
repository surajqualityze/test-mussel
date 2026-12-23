// Members and QR credentials (DATABASE-SCHEMA §4, MEMBER-MANAGEMENT, AUTHORIZATION §3).
//
// Privacy is encoded in the types, not left to the UI:
// - `staffNotes` exists only on `StaffMemberDetail`, and only when the caller holds
//   `members.view_staff_notes`. Members never receive a type that has it (`MemberSelf`).
// - The QR token exists only on `MyQr` and `StaffQr`. Every other QR-related type
//   (`QrCredentialSummary`, search hits, scan outcomes) has no token field.
// - `isTest`, `leadId`, `createdBy` and anonymisation details are staff/system fields.
// tests/unit/contracts/privacy.test.ts asserts all of this at type level.

import type { Gender, InviteStatus, MemberStatus } from "@/types/enums";
import type { MemberValidity } from "@/types/domain/memberships";
import type {
  GymId,
  IsoDate,
  IsoInstant,
  LeadId,
  MemberCode,
  MemberId,
  PhoneE164,
  QrCredentialId,
  QrToken,
  UserId,
} from "@/types/primitives";

export interface NotificationPrefs {
  reminderEmail: boolean;
  announcementEmail: boolean;
}

export interface EmergencyContact {
  relationship?: string | null | undefined;
  name: string | null;
  phone: PhoneE164 | null;
}

/** A member as staff with `members.view` see them. No staff notes, no QR token. */
export interface Member {
  id: MemberId;
  gymId: GymId;
  memberCode: MemberCode;
  userId: UserId | null;
  inviteStatus: InviteStatus;
  fullName: string;
  /** Optional during onboarding (C-87) and cleared by anonymisation. */
  phone: PhoneE164 | null;
  email: string | null;
  dateOfBirth: IsoDate | null;
  gender: Gender | null;
  emergencyContact: EmergencyContact;
  address: string | null;
  /** Storage path; turned into a signed URL for display. */
  photoPath: string | null;
  status: MemberStatus;
  joinedOn: IsoDate;
  leadId: LeadId | null;
  healthConsentAt: IsoInstant | null;
  notificationPrefs: NotificationPrefs;
  /** QA member for production smoke tests; excluded from lists and analytics by default. */
  isTest: boolean;
  anonymizedAt: IsoInstant | null;
  createdBy: UserId | null;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}

/** `staff_member_detail`: the member, current validity and, with the permission, staff notes. */
export interface StaffMemberDetail extends Member {
  /** Present only when the caller holds `members.view_staff_notes`. */
  staffNotes?: string | null;
  validity: MemberValidity;
  qr: QrCredentialSummary | null;
  /** Names of the gym's staff by user id, for "Sold by" and "Recorded by". */
  staffNames: Record<string, string>;
}

/**
 * A member viewing their own profile (member app). Limited fields, never staff-only data.
 * Phone can be absent on a gym-issued account (C-87).
 */
export type MemberSelf = { phone: PhoneE164 | null } & Pick<
  Member,
  | "id"
  | "gymId"
  | "memberCode"
  | "fullName"
  | "email"
  | "dateOfBirth"
  | "gender"
  | "emergencyContact"
  | "address"
  | "photoPath"
  | "status"
  | "joinedOn"
  | "notificationPrefs"
>;

/** `search_members` row: enough to pick the right person at the desk. */
export interface MemberSearchHit {
  id: MemberId;
  memberCode: MemberCode;
  fullName: string;
  phone: PhoneE164 | null;
  photoPath: string | null;
  status: MemberStatus;
  validity: MemberValidity;
}

/** A QR credential's state without its secret (DATABASE-SCHEMA §4: no SELECT on `token`). */
export interface QrCredentialSummary {
  id: QrCredentialId;
  memberId: MemberId;
  isActive: boolean;
  createdAt: IsoInstant;
  revokedAt: IsoInstant | null;
  revokeReason: string | null;
}

/** `get_my_qr`: the member's own active QR. */
export interface MyQr {
  token: QrToken;
  memberCode: MemberCode;
  issuedAt: IsoInstant;
}

/** `staff_get_member_qr` / `regenerate_member_qr` (requires `qr.print` / `qr.regenerate`). */
export interface StaffQr extends MyQr {
  memberId: MemberId;
  fullName: string;
}
