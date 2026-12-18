// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// MembersService on browser demo state (MEMBER-MANAGEMENT). Member codes come from the gym
// counter with no gaps or reuse (MM-1), every member gets a QR (MM-2), staff notes stay with
// staff (MM-6) and members edit only phone and emergency contact (MM-5). Demo QR tokens use the
// real format but protect nothing.

import type { z } from "zod";
import { memberIdSchema } from "@/services/contracts/common";
import {
  anonymizeMemberSchema,
  createMemberSchema,
  inviteMemberSchema,
  memberListFilterSchema,
  memberSearchSchema,
  regenerateQrSchema,
  setMemberStatusSchema,
  updateMemberSchema,
  updateSelfSchema,
  withPastDateOfBirth,
  type CreateMemberInput,
  type MembersService,
} from "@/services/contracts/members";
import { pageRequestSchema } from "@/services/contracts/common";
import { fieldErrorsFrom } from "@/lib/result";
import type { MemberSearchHit, StaffQr } from "@/types/domain/members";
import type { IsoDate, IsoInstant, LeadId, MemberCode, MemberId, PhoneE164, QrCredentialId, QrToken, UserId } from "@/types/primitives";
import { addDays } from "../rules/calendar";
import { fail } from "../rules/fail";
import { base64url } from "../seed/prng";
import { addToOutbox, linkToken } from "../runtime/outbox";
import { copy, type Actor, type Runtime } from "../runtime/context";
import { outstandingOf, paginate, toMember, toMemberSelf, toQrSummary, validityOf } from "../runtime/mappers";
import type { DemoData, MemberRecord, QrCredentialRecord } from "../store/records";

/** MM-7: the name shown in place of an anonymised member's. Their phone becomes null (C-54). */
export const ANONYMISED_NAME = "Anonymised member";

export function findMember(d: DemoData, memberId: MemberId | string): MemberRecord {
  const m = d.members.find((x) => x.id === memberId);
  if (!m) fail("NOT_FOUND");
  return m;
}

export const activeQr = (d: DemoData, memberId: MemberId | string) => d.qrCredentials.find((q) => q.memberId === memberId && q.isActive) ?? null;

function checkEmailFree(d: DemoData, email: string | null, except: MemberId | null) {
  if (!email) return;
  if (d.members.some((m) => m.id !== except && m.anonymizedAt === null && m.email === email)) fail("DUPLICATE_EMAIL", undefined, { email: "Another member already uses this email." });
}

/** A new QR credential in the real format: `mh1_` + base64url(32 random bytes). */
function issueQr(rt: Runtime, memberId: MemberId, actor: UserId, now: IsoInstant): QrCredentialRecord {
  return {
    id: rt.newId() as QrCredentialId,
    memberId,
    isActive: true,
    token: `mh1_${base64url([...rt.randomBytes(32)])}` as QrToken,
    createdAt: now,
    createdBy: actor,
    revokedAt: null,
    revokeReason: null,
    revokedBy: null,
  };
}

/** `create_member`: counter, row, QR, in the caller's write (also used by lead conversion, LD-4). */
export function createMemberIn(rt: Runtime, d: DemoData, input: Omit<CreateMemberInput, "idempotencyKey" | "phone"> & { phone: PhoneE164 | null }, a: Pick<Actor, "user" | "now" | "today" | "can">, leadId: LeadId | null = null): MemberRecord {
  if (input.staffNotes && !a.can("members.view_staff_notes")) fail("FORBIDDEN_FIELD", { field: "staffNotes" }, { staffNotes: "You can't add staff notes." });
  checkEmailFree(d, input.email, null);
  const seq = (d.counters.member ?? 0) + 1;
  d.counters.member = seq;
  const id = rt.newId() as MemberId;
  const member: MemberRecord = {
    id,
    gymId: d.gym.id,
    memberCode: `${d.settings.memberCodePrefix}-${String(seq).padStart(5, "0")}` as MemberCode,
    userId: null,
    inviteStatus: "not_invited",
    fullName: input.fullName,
    phone: input.phone,
    email: input.email,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    emergencyContact: { ...input.emergencyContact },
    address: input.address,
    photoPath: null,
    status: "active",
    joinedOn: a.today,
    leadId,
    healthConsentAt: input.healthConsent ? a.now : null,
    notificationPrefs: { reminderEmail: true, announcementEmail: true },
    isTest: false,
    anonymizedAt: null,
    createdBy: a.user.id,
    createdAt: a.now,
    updatedAt: a.now,
    staffNotes: input.staffNotes,
  };
  d.members.push(member);
  d.qrCredentials.push(issueQr(rt, id, a.user.id, a.now));
  return member;
}

function searchHit(d: DemoData, m: MemberRecord, today: IsoDate): MemberSearchHit {
  return { id: m.id, memberCode: m.memberCode, fullName: m.fullName, phone: m.phone, photoPath: m.photoPath, status: m.status, validity: validityOf(d, m.id, today) };
}

/** AC-MEM-03: partial name, email, the last 4+ phone digits, or the member code. */
function matches(m: MemberRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/[\s\-+()]/g, "");
  if (m.fullName.toLowerCase().includes(q) || m.memberCode.toLowerCase() === q || m.memberCode.toLowerCase().includes(q)) return true;
  if (m.email && m.email.includes(q)) return true;
  return /^\d{4,}$/.test(digits) && m.phone !== null && m.phone.replace(/\D/g, "").endsWith(digits);
}

function staffQr(m: MemberRecord, q: QrCredentialRecord): StaffQr {
  return { token: q.token, memberCode: m.memberCode, issuedAt: q.createdAt, memberId: m.id, fullName: m.fullName };
}

export function createMockMembersService(rt: Runtime): MembersService {
  async function staff(gymId: Parameters<MembersService["create"]>[0], ...anyOf: Parameters<Runtime["need"]>[1][]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, ...anyOf);
    return a;
  }

  /** The signed-in member's own row (any status), or NOT_A_MEMBER. */
  async function self(gymId: Parameters<MembersService["me"]>[0]) {
    await rt.enter();
    const a = rt.actor(gymId);
    if (!a.member) fail("NOT_A_MEMBER");
    return { a, member: a.member };
  }

  function editable(m: MemberRecord) {
    if (m.anonymizedAt !== null) fail("FORBIDDEN_FIELD", { anonymized: true });
  }

  return {
    async create(gymId, input) {
      const a = await staff(gymId, "members.create");
      const parsed = rt.parse(withPastDateOfBirth(createMemberSchema, a.today), input) as CreateMemberInput;
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = parsed;
        return rt.idempotent(d, { key: idempotencyKey, command: "members.create", request, now: a.now }, () => toMember(createMemberIn(rt, d, parsed, a)));
      });
    },

    async update(gymId, input) {
      const a = await staff(gymId, "members.edit");
      const { memberId, patch } = rt.parse(updateMemberSchema, input);
      if (patch.dateOfBirth && patch.dateOfBirth >= a.today) fail("VALIDATION", undefined, { "patch.dateOfBirth": "Date of birth must be in the past." });
      if (patch.staffNotes !== undefined && !a.can("members.view_staff_notes")) fail("FORBIDDEN_FIELD", { field: "staffNotes" }, { "patch.staffNotes": "You can't change staff notes." });
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMember(d, memberId);
        editable(m);
        if (patch.email !== undefined) checkEmailFree(d, patch.email, m.id);
        const changes = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        Object.assign(m, changes, { updatedAt: a.now });
        return toMember(m);
      });
    },

    async setStatus(gymId, input) {
      const a = await staff(gymId, "members.deactivate");
      const { memberId, status } = rt.parse(setMemberStatusSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMember(d, memberId);
        editable(m);
        m.status = status;
        m.updatedAt = a.now;
        return toMember(m);
      });
    },

    async anonymize(gymId, input) {
      const a = await staff(gymId, "members.anonymize");
      const { memberId, reason } = rt.parse(anonymizeMemberSchema, input);
      rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMember(d, memberId);
        if (m.anonymizedAt !== null) return;
        // MM-7: never while checked in.
        if (d.sessions.some((s) => s.memberId === m.id && s.status === "open")) fail("HAS_OPEN_SESSION");
        Object.assign(m, {
          fullName: ANONYMISED_NAME,
          phone: null,
          email: null,
          dateOfBirth: null,
          gender: null,
          emergencyContact: { name: null, phone: null },
          address: null,
          photoPath: null,
          staffNotes: null,
          status: "inactive",
          anonymizedAt: a.now,
          updatedAt: a.now,
        });
        for (const q of d.qrCredentials) {
          if (q.memberId === m.id && q.isActive) Object.assign(q, { isActive: false, revokedAt: a.now, revokeReason: `Anonymised: ${reason}`, revokedBy: a.user.id });
        }
        // MM-7 deletes the Auth user; payments, memberships and attendance rows stay.
        if (m.userId) d.users = d.users.filter((u) => u.id !== m.userId);
        m.userId = null;
      });
    },

    async search(gymId, input) {
      const a = await staff(gymId, "members.view");
      const { query, limit } = rt.parse(memberSearchSchema, input);
      const d = rt.data();
      return d.members
        .filter((m) => m.anonymizedAt === null && !m.isTest && matches(m, query))
        .sort((x, y) => x.fullName.localeCompare(y.fullName))
        .slice(0, limit)
        .map((m) => copy(searchHit(d, m, a.today)));
    },

    async list(gymId, filter, page) {
      const a = await staff(gymId, "members.view");
      const f = rt.parse(memberListFilterSchema, filter);
      const p = rt.parse(pageRequestSchema, page);
      const d = rt.data();
      const rows = d.members
        .filter((m) => m.anonymizedAt === null && (f.includeTest || !m.isTest) && (!f.status || m.status === f.status))
        .map((m) => searchHit(d, m, a.today))
        .filter((h) => {
          const v = h.validity;
          if (f.validity === "expiring_soon") {
            // DATABASE-SCHEMA "Expiring soon": effective end between today and today + N (A-12).
            if (v.status !== "active" || v.effectiveEndDate > addDays(a.today, d.settings.expiringSoonDays)) return false;
          } else if (f.validity && v.status !== f.validity) return false;
          return f.balanceDue === undefined || (outstandingOf(d, h.id) > 0) === f.balanceDue;
        })
        .sort((x, y) => (x.memberCode < y.memberCode ? -1 : 1));
      return copy(paginate(rows, p));
    },

    async detail(gymId, memberId) {
      const a = await staff(gymId, "members.view");
      const id = rt.parse(memberIdSchema, memberId);
      const d = rt.data();
      const m = findMember(d, id);
      const qr = activeQr(d, id);
      const base = { ...toMember(m), validity: validityOf(d, id, a.today), qr: qr && toQrSummary(qr) };
      // MM-6: notes only with the permission; otherwise the field is absent, not null.
      return copy(a.can("members.view_staff_notes") ? { ...base, staffNotes: m.staffNotes } : base);
    },

    async me(gymId) {
      const { member } = await self(gymId);
      return toMemberSelf(member);
    },

    async updateSelf(gymId, input) {
      const { a, member } = await self(gymId);
      if (member.status !== "active") fail("MEMBER_INACTIVE");
      const result = updateSelfSchema.safeParse(input);
      if (!result.success) {
        // C-88 keeps gym-managed identity fields locked.
        const extra = result.error.issues.find((i) => i.code === "unrecognized_keys");
        fail(extra ? "FORBIDDEN_FIELD" : "VALIDATION", extra ? { fields: (extra as z.core.$ZodIssueUnrecognizedKeys).keys } : undefined, fieldErrorsFrom(result.error));
      }
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMember(d, member.id);
        if (result.data.dateOfBirth && result.data.dateOfBirth >= a.today) fail("VALIDATION", undefined, { dateOfBirth: "Enter a date in the past." });
        const user = d.users.find((u) => u.id === a.user.id);
        if (user?.onboarding === "password") fail("FORBIDDEN");
        if (result.data.phone === null && !user?.privacyConsentAt) fail("VALIDATION", undefined, { phone: "Enter a valid mobile number." });
        if (user?.onboarding === "profile") user.onboarding = "saved";
        Object.assign(m, Object.fromEntries(Object.entries(result.data).filter(([, v]) => v !== undefined)), { updatedAt: a.now });
        return toMemberSelf(m);
      });
    },

    async myQr(gymId) {
      const { member } = await self(gymId);
      if (member.status !== "active") fail("MEMBER_INACTIVE");
      const q = activeQr(rt.data(), member.id);
      if (!q) fail("NOT_FOUND");
      return { token: q.token, memberCode: member.memberCode, issuedAt: q.createdAt };
    },

    async staffQr(gymId, memberId) {
      await staff(gymId, "qr.print");
      const id = rt.parse(memberIdSchema, memberId);
      const d = rt.data();
      const m = findMember(d, id);
      const q = activeQr(d, id);
      if (!q || m.anonymizedAt !== null) fail("NOT_FOUND");
      return staffQr(m, q);
    },

    async regenerateQr(gymId, input) {
      const a = await staff(gymId, "qr.regenerate");
      const { memberId, reason } = rt.parse(regenerateQrSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMember(d, memberId);
        editable(m);
        for (const q of d.qrCredentials) {
          if (q.memberId === m.id && q.isActive) Object.assign(q, { isActive: false, revokedAt: a.now, revokeReason: reason, revokedBy: a.user.id });
        }
        const q = issueQr(rt, m.id, a.user.id, a.now);
        d.qrCredentials.push(q);
        return staffQr(m, q);
      });
    },

    async invite(gymId, input) {
      const a = await staff(gymId, "members.invite");
      const { memberId } = rt.parse(inviteMemberSchema, input);
      const token = linkToken(rt.randomBytes);
      const member = rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMember(d, memberId);
        editable(m);
        if (m.status !== "active") fail("MEMBER_INACTIVE");
        // MM-3: an email is needed for app access.
        if (!m.email) fail("VALIDATION", { email: "missing" }, { email: "Add an email address before sending an invite." });
        if (m.inviteStatus === "accepted") fail("VALIDATION", { inviteStatus: "accepted" }, { inviteStatus: "This member already uses the app." });
        if (d.users.some((u) => u.email === m.email)) fail("DUPLICATE_EMAIL");
        m.inviteStatus = "invited";
        m.updatedAt = a.now;
        return toMember(m);
      });
      // Phase 1A: recorded in the demo outbox only, never sent. A resend makes the old link invalid.
      addToOutbox(rt.storage, {
        id: rt.newId(),
        gymId,
        toEmail: member.email!,
        template: "member_invite",
        payload: { token, memberId: member.id, memberCode: member.memberCode, link: `/auth/accept-invite?token=${token}`, demoNotice: "Demo only: this email was not sent." },
        now: a.now,
      });
      return member;
    },
  };
}
