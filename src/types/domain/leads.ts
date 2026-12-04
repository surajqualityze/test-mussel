// Leads and enquiries (DATABASE-SCHEMA §10, LEADS-AND-ENQUIRIES).
// `ip_hash` is a server-side abuse control and never leaves the backend, so it has no field here.
// In Phase 1A website submissions are stored in the visitor's own browser and are not sent to
// the gym (FRONTEND-DATA-STRATEGY §6, C-34).

import type { LeadActivityKind, LeadSource, LeadStatus, LeadType, PreferredTime } from "@/types/enums";
import type { GymId, IsoDate, IsoInstant, LeadActivityId, LeadId, MemberId, PhoneE164, PlanId, UserId } from "@/types/primitives";

export interface LeadUtm {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

export interface Lead {
  id: LeadId;
  gymId: GymId;
  fullName: string;
  phone: PhoneE164;
  email: string | null;
  source: LeadSource;
  type: LeadType;
  interestedPlanId: PlanId | null;
  preferredTime: PreferredTime | null;
  message: string | null;
  status: LeadStatus;
  followUpOn: IsoDate | null;
  assignedTo: UserId | null;
  convertedMemberId: MemberId | null;
  lostReason: string | null;
  /** When the person agreed to be contacted (LD-2). Null only for leads staff entered. */
  consentAt: IsoInstant | null;
  utm: LeadUtm | null;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}

/** Append-only pipeline history. */
export interface LeadActivity {
  id: LeadActivityId;
  leadId: LeadId;
  kind: LeadActivityKind;
  body: string | null;
  fromStatus: LeadStatus | null;
  toStatus: LeadStatus | null;
  actorUserId: UserId | null;
  createdAt: IsoInstant;
}

export interface LeadDetail extends Lead {
  activities: LeadActivity[];
}
