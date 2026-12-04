// AuditService (AUDIT-LOGS; `audit.view`, owner only). CONTRACT ONLY in F2: no demo
// implementation until F10 (C-49). Read-only: entries are written by the services themselves.

import { z } from "zod";
import type { AuditEntry } from "@/types/domain/audit";
import type { GymId } from "@/types/primitives";
import { dateRangeSchema, userIdSchema, type Page, type PageRequest } from "./common";

export const auditFilterSchema = z.intersection(
  dateRangeSchema,
  z.object({
    actorUserId: userIdSchema.optional(),
    entityTable: z.string().max(60).optional(),
    entityId: z.string().max(60).optional(),
    action: z.string().max(60).optional(),
  }),
);
export type AuditFilter = z.output<typeof auditFilterSchema>;

export interface AuditService {
  list(gymId: GymId, filter: AuditFilter, page: PageRequest): Promise<Page<AuditEntry>>;
}
