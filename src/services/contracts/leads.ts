// LeadsService (`submit_lead`, pipeline; LEADS-AND-ENQUIRIES).
// Phase 1A: website submissions are saved in the visitor's own browser only and are NOT sent to
// the gym; the form says so (FRONTEND-DATA-STRATEGY §6, C-34). No email or WhatsApp is sent.

import { z } from "zod";
import { leadSources, leadStatuses, leadTypes, preferredTimes } from "@/types/enums";
import type { Lead, LeadDetail } from "@/types/domain/leads";
import type { Member } from "@/types/domain/members";
import type { GymId, LeadId, UserId } from "@/types/primitives";
import {
  gymSlugSchema,
  indianMobileSchema,
  isoDateSchema,
  leadIdSchema,
  optionalEmailSchema,
  optionalTextSchema,
  planIdSchema,
  textSchema,
  userIdSchema,
  type Page,
  type PageRequest,
} from "./common";
import { createMemberSchema } from "./members";

const utmValue = z.string().trim().max(100).optional();

/** The website enquiry and free-trial forms (LEADS-AND-ENQUIRIES §8, LD-2 consent). */
export const leadSubmissionSchema = z.object({
  gymSlug: gymSlugSchema,
  type: z.enum(leadTypes),
  fullName: textSchema(2, 80, "Name"),
  phone: indianMobileSchema,
  email: optionalEmailSchema,
  interestedPlanId: planIdSchema.nullish().transform((v) => v ?? null),
  preferredTime: z.enum(preferredTimes).nullish().transform((v) => v ?? null),
  message: optionalTextSchema(1000, "Message"),
  consent: z.literal(true, { error: "Please agree to be contacted so the gym can reply." }),
  /** Honeypot: must stay empty (bots fill it). */
  website: z.string().max(0).optional(),
  utm: z
    .object({ source: utmValue, medium: utmValue, campaign: utmValue, term: utmValue, content: utmValue })
    .nullish()
    .transform((v) => v ?? null),
});
export type LeadSubmission = z.output<typeof leadSubmissionSchema>;

/** A lead staff add from a walk-in, call or message. */
export const createLeadSchema = z.object({
  type: z.enum(leadTypes),
  source: z.enum(leadSources).exclude(["website"]),
  fullName: textSchema(2, 80, "Name"),
  phone: indianMobileSchema,
  email: optionalEmailSchema,
  interestedPlanId: planIdSchema.nullish().transform((v) => v ?? null),
  preferredTime: z.enum(preferredTimes).nullish().transform((v) => v ?? null),
  message: optionalTextSchema(1000, "Message"),
});
export type CreateLeadInput = z.output<typeof createLeadSchema>;

export const updateLeadSchema = z.object({
  leadId: leadIdSchema,
  patch: z
    .object({
      status: z.enum(leadStatuses).exclude(["converted"]),
      followUpOn: isoDateSchema.nullable(),
      assignedTo: userIdSchema.nullable(),
      lostReason: optionalTextSchema(300, "Reason"),
    })
    .partial()
    .refine((p) => p.status !== "lost" || !!p.lostReason, { error: "Add why the lead was lost.", path: ["lostReason"] }),
});
export type UpdateLeadInput = z.output<typeof updateLeadSchema>;

export const addLeadActivitySchema = z.object({
  leadId: leadIdSchema,
  kind: z.enum(["note", "call"]),
  body: textSchema(1, 1000, "Note"),
});
export type AddLeadActivityInput = z.output<typeof addLeadActivitySchema>;

/** Converting creates the member with the lead's details pre-filled and links both. */
export const convertLeadSchema = z.object({ leadId: leadIdSchema, member: createMemberSchema });
export type ConvertLeadInput = z.output<typeof convertLeadSchema>;

export const leadFilterSchema = z.object({
  status: z.enum(leadStatuses).optional(),
  type: z.enum(leadTypes).optional(),
  followUpDue: z.boolean().optional(),
});
export type LeadFilter = z.output<typeof leadFilterSchema>;

export interface LeadsService {
  /** Public (anon), rate limited (RATE_LIMITED). Returns nothing about the stored lead. */
  submit(input: LeadSubmission): Promise<void>;
  create(gymId: GymId, input: CreateLeadInput): Promise<Lead>;
  list(gymId: GymId, filter: LeadFilter, page: PageRequest): Promise<Page<Lead>>;
  detail(gymId: GymId, leadId: LeadId): Promise<LeadDetail>;
  update(gymId: GymId, input: UpdateLeadInput): Promise<Lead>;
  addActivity(gymId: GymId, input: AddLeadActivityInput): Promise<LeadDetail>;
  /** Staff names for owners and activity lines; `active` marks who a lead can be given to. */
  team(gymId: GymId): Promise<{ id: UserId; name: string; active: boolean }[]>;
  convert(gymId: GymId, input: ConvertLeadInput): Promise<{ lead: Lead; member: Member }>;
}
