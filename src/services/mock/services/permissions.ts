// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// PermissionsService from the role matrix (src/lib/permissions/matrix.ts). In Phase 1A the answer
// only shapes the UI; it protects nothing.

import type { PermissionsService } from "@/services/contracts/permissions";
import { permissionsFor } from "@/lib/permissions/matrix";
import type { Runtime } from "../runtime/context";

export function createMockPermissionsService(rt: Runtime): PermissionsService {
  return {
    async myPermissions(gymId) {
      await rt.enter();
      const current = rt.currentSession(rt.clock().now());
      // Signed out, another gym, or a member with no staff role: nothing.
      if (!current || current.session.gymId !== gymId) return [];
      return permissionsFor(current.roles);
    },

    async assertPerm(gymId, permission) {
      await rt.enter();
      rt.need(rt.actor(gymId), permission);
    },
  };
}
