// Audit log (DATABASE-SCHEMA §11, AUDIT-LOGS). Contract-only in F2: demo service arrives with F10.
// Before/after payloads never include QR tokens (DATABASE-SCHEMA §4).

import type { AppRole } from "@/types/enums";
import type { AuditEntryId, GymId, IsoInstant, UserId } from "@/types/primitives";

/** Append-only. `actorUserId` null = system (jobs). */
export interface AuditEntry {
  id: AuditEntryId;
  gymId: GymId;
  occurredAt: IsoInstant;
  actorUserId: UserId | null;
  actorRoles: AppRole[];
  /** `insert` / `update` / `delete`, or a domain verb such as `membership.freeze`. */
  action: string;
  entityTable: string;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  requestId: string | null;
}
