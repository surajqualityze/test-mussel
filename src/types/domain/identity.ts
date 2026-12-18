// Accounts, staff roles and the signed-in session (DATABASE-SCHEMA §3, AUTHENTICATION,
// AUTHORIZATION-AND-PERMISSIONS §1). Demo personas are a Phase 1A mock concept and live with the
// mock auth service (F2b), not here.

import type { AppRole, MemberStatus } from "@/types/enums";
import type { GymId, IsoInstant, MemberId, UserId } from "@/types/primitives";

export interface Profile {
  userId: UserId;
  fullName: string | null;
  avatarPath: string | null;
}

export interface StaffRole {
  gymId: GymId;
  userId: UserId;
  role: AppRole;
  isActive: boolean;
}

/**
 * Who is signed in, and in what capacity at the gym. A user may be staff (one or more roles,
 * permissions are their union), a member, or both. Permissions themselves come from
 * PermissionsService, so this type never claims to grant anything.
 */
export interface Session {
  onboarding?: "password" | "profile" | "skipped" | "saved" | "welcome";
  userId: UserId;
  email: string;
  fullName: string | null;
  gymId: GymId;
  /** Active staff roles at this gym; empty for members. */
  staffRoles: AppRole[];
  /** Set when the user is an active member of this gym. */
  memberId: MemberId | null;
  /**
   * The status of the user's member record at this gym, or null when they have none. An
   * inactive member signs in with `memberId: null` and sees only the "account inactive" notice
   * and their profile (AU-3, C-53 D7).
   */
  memberStatus: MemberStatus | null;
  expiresAt: IsoInstant;
}

export type SessionChange = { type: "signed_in"; session: Session } | { type: "signed_out" };
