// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// LeadsService on browser demo state (LEADS-AND-ENQUIRIES). Phase 1A: a website enquiry is saved
// in the visitor's own browser and is NOT sent to the gym (C-34); no email or WhatsApp is sent.
// A repeat enquiry from the same phone within 7 days adds to the open lead (LD-1); every status
// change is an append-only activity (LD-3); converting creates the member in the same write (LD-4).

import { leadIdSchema, pageRequestSchema } from "@/services/contracts/common";
import { addLeadActivitySchema, convertLeadSchema, createLeadSchema, leadFilterSchema, leadSubmissionSchema, updateLeadSchema, type LeadsService } from "@/services/contracts/leads";
import { withPastDateOfBirth } from "@/services/contracts/members";
import type { Lead, LeadActivity, LeadDetail } from "@/types/domain/leads";
import type { LeadActivityKind, LeadStatus } from "@/types/enums";
import type { IsoInstant, LeadActivityId, LeadId, UserId } from "@/types/primitives";
import { daysBetween, gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import { copy, type Runtime } from "../runtime/context";
import { paginate, toMember } from "../runtime/mappers";
import type { DemoData } from "../store/records";
import { createMemberIn } from "./members";

/** LD-1: a website submission within this many days of an open lead updates it instead. */
export const LEAD_DUPLICATE_DAYS = 7;
const OPEN = (s: LeadStatus) => s !== "converted" && s !== "lost";

/**
 * Notes the system adds itself (C-54). They have no author (`actorUserId: null`) and say so in
 * their wording, so nobody reads them as something a staff member wrote or said.
 */
export const SYSTEM_NOTE_PREFIX = "Automatic note:";

/**
 * A plan the visitor picked that isn't offered (any more). The lead links no plan and keeps the
 * message as sent; the note keeps the submitted id, labelled as an internal reference so it is
 * never read as a plan name (C-54).
 */
export const unknownPlanNote = (planRef: string) =>
  `${SYSTEM_NOTE_PREFIX} the plan chosen on the form doesn't match any plan currently offered, so no plan is linked to this lead.\n` +
  `Internal reference (not a plan name): unresolved-plan-id ${planRef}`;

/** LD-1: what a repeat submission said, quoted as sent; it is added to the open lead. */
function repeatNote(s: { type: string; preferredTime: string | null; message: string | null }, planName: string | null): string {
  return [
    `${SYSTEM_NOTE_PREFIX} a repeat website ${s.type === "free_trial" ? "free-trial request" : "enquiry"} from the same phone number was added to this open lead (LD-1).`,
    planName && `Plan asked about: ${planName}.`,
    s.preferredTime && `Preferred time: ${s.preferredTime}.`,
    s.message && `Message as submitted: "${s.message}"`,
  ]
    .filter(Boolean)
    .join("\n");
}

function findLead(d: DemoData, id: LeadId): Lead {
  const lead = d.leads.find((l) => l.id === id);
  if (!lead) fail("NOT_FOUND");
  return lead;
}

function detailOf(d: DemoData, lead: Lead): LeadDetail {
  const activities = d.leadActivities.filter((x) => x.leadId === lead.id).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return copy({ ...lead, activities });
}

export function createMockLeadsService(rt: Runtime): LeadsService {
  function activity(lead: Lead, kind: LeadActivityKind, now: IsoInstant, actor: UserId | null, extra: Partial<LeadActivity> = {}): LeadActivity {
    return { id: rt.newId() as LeadActivityId, leadId: lead.id, kind, body: null, fromStatus: null, toStatus: null, actorUserId: actor, createdAt: now, ...extra };
  }

  async function staff(gymId: Parameters<LeadsService["create"]>[0], ...anyOf: Parameters<Runtime["need"]>[1][]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, ...anyOf);
    return a;
  }

  return {
    async submit(input) {
      // Public (no session). Demo only: stored in this browser, never sent to the gym.
      await rt.enter();
      // Honeypot: a bot that fills it gets the normal success and nothing is stored.
      if (input && typeof input === "object" && typeof (input as { website?: unknown }).website === "string" && (input as { website: string }).website.length > 0) return;
      const s = rt.parse(leadSubmissionSchema, input);
      const c = rt.clock();
      const now = c.now();
      const today = c.today();
      rt.write((d) => {
        if (s.gymSlug !== d.gym.slug) fail("NOT_FOUND");
        // The message is stored exactly as sent. An unknown or retired plan isn't linked, but the
        // reference the form sent is kept in an automatic note (C-54).
        const plan = s.interestedPlanId ? d.plans.find((p) => p.id === s.interestedPlanId && p.isActive) : undefined;
        const unknownPlanRef = s.interestedPlanId && !plan ? s.interestedPlanId : null;
        const open = d.leads
          .filter((l) => l.phone === s.phone && OPEN(l.status) && daysBetween(gymDate(l.createdAt), today) <= LEAD_DUPLICATE_DAYS)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
        if (open) {
          d.leadActivities.push(activity(open, "note", now, null, { body: repeatNote(s, plan?.name ?? null) }));
          if (unknownPlanRef) d.leadActivities.push(activity(open, "note", now, null, { body: unknownPlanNote(unknownPlanRef) }));
          open.updatedAt = now;
          return;
        }
        const lead: Lead = {
          id: rt.newId() as LeadId,
          gymId: d.gym.id,
          fullName: s.fullName,
          phone: s.phone,
          email: s.email,
          source: "website",
          type: s.type,
          interestedPlanId: plan?.id ?? null,
          preferredTime: s.preferredTime,
          message: s.message,
          status: "new",
          followUpOn: null,
          assignedTo: null,
          convertedMemberId: null,
          lostReason: null,
          // LD-2: the form can't be sent without consent.
          consentAt: now,
          utm: s.utm ? Object.fromEntries(Object.entries(s.utm).filter(([, v]) => v)) : null,
          createdAt: now,
          updatedAt: now,
        };
        d.leads.push(lead);
        if (unknownPlanRef) d.leadActivities.push(activity(lead, "note", now, null, { body: unknownPlanNote(unknownPlanRef) }));
      });
    },

    async create(gymId, input) {
      const a = await staff(gymId, "leads.manage");
      const l = rt.parse(createLeadSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        if (l.interestedPlanId && !d.plans.some((p) => p.id === l.interestedPlanId)) fail("VALIDATION", undefined, { interestedPlanId: "Choose one of the gym's plans." });
        const lead: Lead = { id: rt.newId() as LeadId, gymId, ...l, status: "new", followUpOn: null, assignedTo: null, convertedMemberId: null, lostReason: null, consentAt: null, utm: null, createdAt: a.now, updatedAt: a.now };
        d.leads.push(lead);
        return copy(lead);
      });
    },

    async list(gymId, filter, page) {
      const a = await staff(gymId, "leads.view");
      const f = rt.parse(leadFilterSchema, filter);
      const p = rt.parse(pageRequestSchema, page);
      const rows = rt
        .data()
        .leads.filter(
          (l) =>
            (!f.status || l.status === f.status) &&
            (!f.type || l.type === f.type) &&
            (f.followUpDue === undefined || (OPEN(l.status) && l.followUpOn !== null && l.followUpOn <= a.today) === f.followUpDue),
        )
        .sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt));
      return copy(paginate(rows, p));
    },

    async detail(gymId, leadId) {
      await staff(gymId, "leads.view");
      const id = rt.parse(leadIdSchema, leadId);
      const d = rt.data();
      return detailOf(d, findLead(d, id));
    },

    async update(gymId, input) {
      const a = await staff(gymId, "leads.manage");
      const { leadId, patch } = rt.parse(updateLeadSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const lead = findLead(d, leadId);
        if (lead.status === "converted") fail("VALIDATION", { status: "converted" }, { _form: "This lead is already a member." });
        if (patch.assignedTo && !d.staff.some((s) => s.userId === patch.assignedTo && s.isActive)) fail("VALIDATION", undefined, { "patch.assignedTo": "Choose a staff member." });
        if (patch.status !== undefined && patch.status !== lead.status) {
          // LD-3: every status change is recorded; LD-5: lost needs a reason (schema).
          d.leadActivities.push(activity(lead, "status_change", a.now, a.user.id, { fromStatus: lead.status, toStatus: patch.status, body: patch.status === "lost" ? (patch.lostReason ?? null) : null }));
          lead.status = patch.status;
          lead.lostReason = patch.status === "lost" ? (patch.lostReason ?? null) : null;
        }
        if (patch.followUpOn !== undefined) lead.followUpOn = patch.followUpOn;
        if (patch.assignedTo !== undefined) lead.assignedTo = patch.assignedTo;
        lead.updatedAt = a.now;
        return copy(lead);
      });
    },

    async addActivity(gymId, input) {
      const a = await staff(gymId, "leads.manage");
      const x = rt.parse(addLeadActivitySchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const lead = findLead(d, x.leadId);
        d.leadActivities.push(activity(lead, x.kind, a.now, a.user.id, { body: x.body }));
        lead.updatedAt = a.now;
        return detailOf(d, lead);
      });
    },

    async team(gymId) {
      await staff(gymId, "leads.view");
      const d = rt.data();
      return d.staff.filter((s) => s.role !== "trainer").map((s) => ({ id: s.userId, name: d.users.find((u) => u.id === s.userId)?.fullName ?? "Former staff", active: s.isActive }));
    },

    async convert(gymId, input) {
      const a = await staff(gymId, "leads.manage");
      rt.need(a, "members.create");
      const c = rt.parse(convertLeadSchema, input);
      rt.parse(withPastDateOfBirth(convertLeadSchema.shape.member, a.today), c.member);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...member } = c.member;
        return rt.idempotent(d, { key: idempotencyKey, command: "leads.convert", request: { leadId: c.leadId, member }, now: a.now }, () => {
          const lead = findLead(d, c.leadId);
          if (lead.status === "converted") fail("VALIDATION", { status: "converted" }, { _form: "This lead is already a member." });
          // LD-4: the member and the link are created together.
          const created = createMemberIn(rt, d, c.member, a, lead.id);
          d.leadActivities.push(activity(lead, "status_change", a.now, a.user.id, { fromStatus: lead.status, toStatus: "converted" }));
          Object.assign(lead, { status: "converted", convertedMemberId: created.id, lostReason: null, updatedAt: a.now });
          return { lead: copy(lead), member: toMember(created) };
        });
      });
    },
  };
}
