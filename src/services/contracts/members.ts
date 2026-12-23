// MembersService (`create_member`, `update_member`, `search_members`, QR functions;
// MEMBER-MANAGEMENT, API-ARCHITECTURE §1 Members and QR).

import { z } from "zod";
import { emailSchema } from "./common";
import { newPasswordSchema } from "./auth";
import { genders, memberStatuses } from "@/types/enums";
import type { Member, MemberSearchHit, MemberSelf, MyQr, StaffMemberDetail, StaffQr } from "@/types/domain/members";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import {
  idempotencyKeySchema,
  isoDateSchema,
  leadIdSchema,
  memberIdSchema,
  optionalEmailSchema,
  optionalPhoneSchema,
  optionalTextSchema,
  phoneSchema,
  reasonSchema,
  textSchema,
  type Page,
  type PageRequest,
} from "./common";

const emergencyContactSchema = z.object({
  name: optionalTextSchema(120, "Emergency contact name"),
  phone: optionalPhoneSchema,
});

const dateOfBirthSchema = isoDateSchema
  .refine((d) => d >= "1920-01-01", { error: "Enter a date of birth from 1920 onwards." })
  .nullish()
  .transform((v) => v ?? null);

/** MEMBER-MANAGEMENT §8: name 2–120, phone E.164, email optional, DOB in the past and ≥ 1920. */
export const memberProfileSchema = z.object({
  fullName: textSchema(2, 120, "Name"),
  phone: phoneSchema,
  email: optionalEmailSchema,
  dateOfBirth: dateOfBirthSchema,
  gender: z.enum(genders).nullish().transform((v) => v ?? null),
  emergencyContact: emergencyContactSchema,
  address: optionalTextSchema(300, "Address"),
});

export const createMemberSchema = memberProfileSchema.extend({
  /** Requires `members.view_staff_notes`. */
  staffNotes: optionalTextSchema(2000, "Staff notes"),
  /** Health declaration accepted at registration (Q-04). */
  healthConsent: z.boolean().default(false),
  idempotencyKey: idempotencyKeySchema,
});
export type CreateMemberInput = z.output<typeof createMemberSchema>;

/** Staff edit (`members.edit`). Send only the changed fields. */
export const updateMemberSchema = z.object({
  memberId: memberIdSchema,
  patch: createMemberSchema.omit({ idempotencyKey: true, healthConsent: true }).partial(),
});
export type UpdateMemberInput = z.output<typeof updateMemberSchema>;

/**
 * Member self-edit (C-88). Strict, so any
 * other field is rejected here and, from Phase 1B, by the database (FORBIDDEN_FIELD).
 */
export const updateSelfSchema = z
  .object({
    phone: optionalPhoneSchema,
    gender: memberProfileSchema.shape.gender,
    dateOfBirth: dateOfBirthSchema,
    address: memberProfileSchema.shape.address,
    emergencyContact: emergencyContactSchema.extend({ relationship: optionalTextSchema(50, "Relationship").optional() }),
    photoPath: z.string().max(200000).regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/).nullable(),
  })
  .partial()
  .strict();
export type UpdateSelfInput = z.output<typeof updateSelfSchema>;

export const setMemberStatusSchema = z.object({
  memberId: memberIdSchema,
  status: z.enum(memberStatuses),
  reason: reasonSchema(),
});
export type SetMemberStatusInput = z.output<typeof setMemberStatusSchema>;

export const anonymizeMemberSchema = z.object({ memberId: memberIdSchema, reason: reasonSchema() });
export type AnonymizeMemberInput = z.output<typeof anonymizeMemberSchema>;

/** Name, phone (last 4+ digits) or `MH-` code. */
export const memberSearchSchema = z.object({
  query: textSchema(1, 80, "Search"),
  limit: z.number().int().min(1).max(50).default(20),
});
export type MemberSearchInput = z.output<typeof memberSearchSchema>;

export const memberListFilterSchema = z.object({
  status: z.enum(memberStatuses).optional(),
  validity: z.enum(["active", "grace", "expired", "frozen", "upcoming", "none", "expiring_soon"]).optional(),
  balanceDue: z.boolean().optional(),
  includeTest: z.boolean().default(false),
});
export type MemberListFilter = z.output<typeof memberListFilterSchema>;

export const regenerateQrSchema = z.object({ memberId: memberIdSchema, reason: reasonSchema() });
export type RegenerateQrInput = z.output<typeof regenerateQrSchema>;

export const inviteMemberSchema = z.object({ memberId: memberIdSchema });
export type InviteMemberInput = z.output<typeof inviteMemberSchema>;

/** Adds "date of birth is in the past" to any schema with `dateOfBirth`. */
export const withPastDateOfBirth = <S extends z.ZodType<{ dateOfBirth?: IsoDate | null }>>(schema: S, today: IsoDate) =>
  schema.refine((v) => !v.dateOfBirth || v.dateOfBirth < today, {
    error: "Date of birth must be in the past.",
    path: ["dateOfBirth"],
  });

export const temporaryPassword = newPasswordSchema.refine(
  (value) => !["1234567890", "password123", "qwerty12345", "password1234", "demo-password"].includes(value.toLowerCase()),
  "Choose a different, less common password.",
);

export const registerSchema = createMemberSchema.omit({ idempotencyKey: true, healthConsent: true }).extend({
  email: emailSchema,
  phone: optionalPhoneSchema,
  password: temporaryPassword,
  leadId: leadIdSchema.optional(),
});

export type RegisterInput = z.input<typeof registerSchema>;
export type IssuedAccount = Pick<Member, "id" | "fullName" | "memberCode"> & { email: string; expiresAt: string };
export type AccountState = { state: "issued" | "expired" | "revoked" | "replaced" | "none"; expiresAt?: string; setAt?: string };

export interface DirectoryMember extends MemberSearchHit {
  account: AccountState;
  email: Member["email"];
  joinedOn: Member["joinedOn"];
  lastVisit: Member["joinedOn"] | null;
  visitsThisMonth: number;
  expiring: boolean;
  /** Start of the membership in `validity`. */
  startDate: Member["joinedOn"] | null;
  balanceDue: boolean | null;
  /** Total owed; null without `payments.view_all`. */
  outstanding: number | null;
}

export interface MembersService {
  register(gymId: GymId, input: RegisterInput): Promise<IssuedAccount>;
  issuePassword(gymId: GymId, memberId: MemberId, password: string): Promise<IssuedAccount>;
  directory(gymId: GymId): Promise<DirectoryMember[]>;
  /** DUPLICATE_EMAIL, INVALID_PHONE. Issues the member code and the first QR. */
  create(gymId: GymId, input: CreateMemberInput): Promise<Member>;
  update(gymId: GymId, input: UpdateMemberInput): Promise<Member>;
  setStatus(gymId: GymId, input: SetMemberStatusInput): Promise<Member>;
  /** HAS_OPEN_SESSION. Irreversible (A-19). */
  anonymize(gymId: GymId, input: AnonymizeMemberInput): Promise<void>;
  search(gymId: GymId, input: MemberSearchInput): Promise<MemberSearchHit[]>;
  list(gymId: GymId, filter: MemberListFilter, page: PageRequest): Promise<Page<MemberSearchHit>>;
  /** Staff notes only with `members.view_staff_notes`. */
  detail(gymId: GymId, memberId: MemberId): Promise<StaffMemberDetail>;
  /** NOT_A_MEMBER. */
  me(gymId: GymId): Promise<MemberSelf>;
  /** FORBIDDEN_FIELD. */
  updateSelf(gymId: GymId, input: UpdateSelfInput): Promise<MemberSelf>;
  /** NOT_A_MEMBER, MEMBER_INACTIVE. */
  myQr(gymId: GymId): Promise<MyQr>;
  /** `qr.print`. */
  staffQr(gymId: GymId, memberId: MemberId): Promise<StaffQr>;
  /** `qr.regenerate`; revokes the old QR. REASON_REQUIRED. */
  regenerateQr(gymId: GymId, input: RegenerateQrInput): Promise<StaffQr>;
  /** Sends or resends the app invite (`members.invite`). In Phase 1A it is only recorded in the demo outbox. */
  invite(gymId: GymId, input: InviteMemberInput): Promise<Member>;
}
