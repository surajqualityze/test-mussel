// The role → permission matrix (AUTHORIZATION-AND-PERMISSIONS §3). Production code: Phase 1B seeds
// `role_permissions` from it and the database enforces it. In Phase 1A it is evaluated in the
// browser and only shapes the UI; dev tools can get past it, so it protects nothing.
//
// A member is not a role (§1): members reach their own data through the `my*`/`me` service
// methods, never through these keys. The trainer role is Phase 2 and gets nothing yet (its
// "assigned members only" grants need trainer assignments, which don't exist in v1).
// tests/unit/permissions/matrix.test.ts compares this with a copy of the spec table.

import type { AppRole } from "@/types/enums";
import { permissionKeys, type PermissionKey } from "./keys";

/** Progress photos are private even from the owner (§3: ✗ for every staff role). */
const NOBODY: readonly PermissionKey[] = ["progress_photos.view"];

const RECEPTIONIST: readonly PermissionKey[] = [
  "members.view",
  "members.create",
  "members.edit",
  "members.view_staff_notes",
  "members.invite",
  "qr.print",
  "qr.regenerate",
  "memberships.view",
  "memberships.sell",
  "memberships.renew",
  "memberships.discount_preset",
  "memberships.freeze",
  "payments.create",
  "payments.view_member",
  "payments.print_receipt",
  "attendance.scan",
  "attendance.override",
  "attendance.view",
  "attendance.correct_today",
  "attendance.analytics",
  "body_metrics.record",
  "body_metrics.view",
  "dashboard.operational",
  "reports.operational",
  "leads.view",
  "leads.manage",
];

export const roleMatrix: Readonly<Record<AppRole, readonly PermissionKey[]>> = {
  owner: permissionKeys.filter((k) => !NOBODY.includes(k)),
  receptionist: RECEPTIONIST,
  trainer: [],
};

/** The union of the roles' permissions, in catalogue order. */
export function permissionsFor(roles: readonly AppRole[]): PermissionKey[] {
  const granted = new Set(roles.flatMap((r) => roleMatrix[r]));
  return permissionKeys.filter((k) => granted.has(k));
}

/** True when any of the roles grants the permission. UI gating only until Phase 1B. */
export const can = (roles: readonly AppRole[], permission: PermissionKey): boolean => roles.some((r) => roleMatrix[r].includes(permission));
