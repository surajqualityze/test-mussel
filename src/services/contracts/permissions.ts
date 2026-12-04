// PermissionsService (`my_permissions` / `assert_perm`, AUTHORIZATION-AND-PERMISSIONS §2–3).
// Phase 1A answers come from the role matrix in the browser and only shape the UI; from Phase 1B
// the database enforces every permission and these calls just report it.

import { z } from "zod";
import { permissionKeys, type PermissionKey } from "@/lib/permissions/keys";
import type { GymId } from "@/types/primitives";

export const permissionKeySchema = z.enum(permissionKeys);

export interface PermissionsService {
  /** The union of the caller's active roles' permissions at the gym (empty when signed out). */
  myPermissions(gymId: GymId): Promise<PermissionKey[]>;
  /** Resolves, or throws FORBIDDEN. */
  assertPerm(gymId: GymId, permission: PermissionKey): Promise<void>;
}
