import { z } from "zod";
import { paymentMethods } from "@/types/enums";
import {
  emailSchema,
  isoDateSchema,
  isoInstantSchema,
  localTimeSchema,
  memberIdSchema,
  textSchema,
  userIdSchema,
} from "./common";
import type { GymId, MemberId, UserId } from "@/types/primitives";
import type { TrainerRecord } from "./trainer";

/** The portal's `/trainer/...` addresses and gym roles must never be mistaken for a person. */
const reservedUsernames = ["admin", "coach", "fit", "owner", "reception", "receptionist", "staff", "support", "system", "trainer", "trainers", "musclehub"];

/** C-69: 3–30 characters, starts with a letter. One schema for the owner's suggestion and the trainer's choice. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, { error: "Use at least 3 characters." })
  .max(30, { error: "Use at most 30 characters." })
  .regex(/^[a-z]/, { error: "Start the username with a letter." })
  .regex(/^[a-z0-9._]+$/, { error: "Use only letters, numbers, dots and underscores." })
  .refine((name) => !reservedUsernames.includes(name), { error: "This username is reserved. Choose another." });

export const coachInput = z
  .object({
    fullName: textSchema(2, 80, "Trainer name"),
    email: emailSchema,
    username: usernameSchema,
    capacity: z.int().min(1).max(200),
    offersPt: z.boolean(),
    shiftStart: localTimeSchema,
    shiftEnd: localTimeSchema,
  })
  .refine((c) => c.shiftStart < c.shiftEnd, { error: "The shift must end after it starts." });
export const coachSchema = coachInput.safeExtend({
  id: userIdSchema,
  status: z.enum(["invited", "setup_incomplete", "pending_approval", "active", "suspended", "inactive"]),
  /** Set once, when the trainer confirms or changes the suggested username during set-up (C-69). */
  usernameConfirmed: z.boolean().optional(),
  /** The one link that works. Null once used or revoked. */
  invite: z.object({ id: z.string().min(1), sentAt: isoInstantSchema, expiresAt: isoInstantSchema }).nullable().optional(),
});
export type Coach = z.output<typeof coachSchema>;

export const packageInput = z.object({
  category: textSchema(2, 50, "Category"),
  type: z.enum(["Single", "Buddy"]),
  sessions: z.int().min(1).max(365),
  minutes: z.int().min(15).max(180),
  months: z.int().min(1).max(12),
  price: z.int().min(1).max(100000000).nullable(),
  coaches: z.array(userIdSchema).min(1, { error: "Choose a trainer." }),
});
export const offerSchema = packageInput.extend({ id: z.guid(), active: z.boolean() });
export type Offer = z.output<typeof offerSchema>;
export const ptPayment = z
  .object({
    method: z.enum(paymentMethods),
    reference: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9\-/ ]{6,35}$/)
      .nullable(),
    amount: z.int().positive(),
  })
  .refine((p) => !["upi", "bank_transfer"].includes(p.method) || !!p.reference, { error: "Add the UPI or bank reference." });

const purchaseSchema = z.strictObject({
  id: z.guid(),
  memberId: memberIdSchema,
  buddyId: memberIdSchema.nullable(),
  coachId: userIdSchema,
  terms: offerSchema,
  requestedAt: isoInstantSchema,
  requestedBy: userIdSchema,
  deadline: isoInstantSchema.nullable(),
  cancelledAt: isoInstantSchema.nullable(),
  paid: ptPayment.safeExtend({ on: isoDateSchema, expires: isoDateSchema, by: userIdSchema }).nullable(),
});
export const coachingSchema = z.strictObject({
  shifts: z
    .array(
      z.strictObject({
        id: z.guid(),
        coach: userIdSchema,
        start: isoInstantSchema,
        end: isoInstantSchema.nullable(),
        auto: z.boolean(),
        openedBy: userIdSchema,
        closedBy: userIdSchema.nullable(),
      }),
    )
    .optional(),
  coaches: z.array(coachSchema),
  offers: z.array(offerSchema),
  requests: z.array(purchaseSchema),
  credits: z.array(
    z.strictObject({ purchase: z.guid(), delta: z.int(), at: isoInstantSchema, by: userIdSchema, reason: z.string().min(1), booking: z.string().min(1).optional() }),
  ),
  links: z.array(
    z.strictObject({
      coachId: userIdSchema,
      memberId: memberIdSchema,
      started: isoInstantSchema,
      ended: isoInstantSchema.nullable(),
    }),
  ),
  events: z.array(
    z.strictObject({ actor: userIdSchema, at: isoInstantSchema, action: z.string(), record: z.string(), reason: z.string() }),
  ),
});
export type Coaching = z.output<typeof coachingSchema>;
export type Purchase = z.output<typeof purchaseSchema>;
export type PtDesk = { coaches: Pick<Coach, "id" | "fullName">[]; offers: Offer[]; requests: Purchase[] };
export type MemberPackage = Purchase & { credits: Coaching["credits"]; coachName: string };
/** Never their notes, logs or bookings: those are about members and stay with the trainer. */
export type TrainerSubmission = Pick<TrainerRecord, "profile" | "week" | "timeOff" | "corrections">;

export interface CoachingService {
  /** A new link; every earlier one stops. Only while the trainer hasn't accepted. */
  resendInvite(gym: GymId, id: UserId): Promise<void>;
  revokeInvite(gym: GymId, id: UserId, reason: string): Promise<void>;
  management(gym: GymId): Promise<Coaching>;
  /** What a trainer wrote in their portal, for the owner to read. Null until they have an account. `staff.manage`. */
  submission(gym: GymId, id: UserId): Promise<TrainerSubmission | null>;
  desk(gym: GymId): Promise<PtDesk>;
  /** One member's paid packages, with the credits recorded against each. `members.view`. */
  packages(gym: GymId, member: MemberId): Promise<MemberPackage[]>;
  trainer(gym: GymId, input: z.output<typeof coachInput>, id?: UserId): Promise<Coach>;
  status(gym: GymId, id: UserId, status: Coach["status"], reason: string): Promise<void>;
  assign(gym: GymId, member: MemberId, to: UserId | null, previous?: UserId): Promise<void>;
  offer(gym: GymId, input: z.output<typeof packageInput>, id?: string): Promise<Offer>;
  toggle(gym: GymId, id: string, active: boolean): Promise<void>;
  request(gym: GymId, offer: string, coach: UserId, member: MemberId, buddy: MemberId | null): Promise<Purchase>;
  cancel(gym: GymId, id: string): Promise<void>;
  pay(gym: GymId, id: string, payment: z.output<typeof ptPayment>): Promise<Purchase>;
}
