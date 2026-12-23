// TrainerService: everything the Trainer Portal reads and changes (TRAINER-MANAGEMENT, C-66…C-77).
// One read returns the signed-in trainer's own portfolio; one update takes a typed action, so every
// screen shares the same rules and the same answer. Trainers never see payments or staff notes (TR-2).

import { z } from "zod";
import type { GymId, IsoInstant } from "@/types/primitives";
import { bookingStatuses, correctionKinds, noteVisibilities, packCategories, settingKeys, templateFocuses } from "@/types/trainer";
import { isoDateSchema, isoInstantSchema } from "./common";
import { usernameSchema, type Coach } from "./coaching";

const idSchema = z.string().min(1).max(64);
const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/, { error: "Choose a time in 15-minute steps." });
const textSchema = (max: number, missing = "Fill this in.") => z.string().trim().min(1, { error: missing }).max(max, { error: `Use at most ${max} characters.` });


const certification = z.object({ id: idSchema, name: textSchema(80), issuer: textSchema(80), validUntil: isoDateSchema.nullable(), file: z.string().max(120).nullable(), verified: z.boolean() });
const profile = z.object({
  photo: z.string().max(200_000).nullable(),
  bio: z.string().max(300),
  specialisations: z.array(z.string().max(40)).max(12),
  languages: z.array(z.string().max(40)).max(12),
  experience: z.string().max(40),
  certifications: z.array(certification).max(20),
});
const range = z.object({ from: timeSchema, to: timeSchema });
/** Monday first. An empty list is a day off. */
const week = z.array(z.array(range).max(4)).length(7);

const client = z.object({
  /** `username` is empty for gym members: they have none yet, so screens show the member code. */
  id: idSchema, name: textSchema(80), username: z.string(), memberCode: z.string(), plan: z.string(), planUntil: isoDateSchema.nullable(),
  joined: isoDateSchema, phone: z.string(), sharesLogs: z.boolean(), askedToShare: z.boolean(), lastVisit: isoDateSchema.nullable(),
  /** What the member's own plan holds on Monday, for comparing a recommendation (C-67). */
  currentPlan: z.string(), goal: z.string(),
});
const pack = z.object({
  id: z.string(), clientIds: z.array(idSchema).min(1).max(2), offerId: z.string(), category: z.enum(packCategories),
  sessions: z.number().int().positive(), start: isoDateSchema, expires: isoDateSchema, reminded: isoInstantSchema.nullable(),
});
const booking = z.object({
  id: idSchema, packId: z.string(), start: isoInstantSchema, requested: isoInstantSchema, status: z.enum(bookingStatuses),
  focus: z.string(), checkedIn: isoInstantSchema.nullable(), decided: isoInstantSchema.nullable(), reason: z.string().max(300).nullable(),
  /** Times the trainer suggested instead; the member picks one. */
  suggested: z.array(isoInstantSchema).max(3), message: z.string().max(300).nullable(),
  /** The trainer asked the owner to correct the outcome. */
  review: z.boolean(),
});
const timeOff = z.object({ id: idSchema, from: isoDateSchema, to: isoDateSchema, reason: textSchema(120), status: z.enum(["waiting", "approved", "withdrawn"]) });
const shift = z.object({ id: idSchema, date: isoDateSchema, in: isoInstantSchema.nullable(), out: isoInstantSchema.nullable(), leave: z.boolean() });
const correction = z.object({ id: idSchema, date: isoDateSchema, kind: z.enum(correctionKinds), time: timeSchema, note: z.string().max(300), sent: isoInstantSchema });
const exercise = z.object({ name: textSchema(80), sets: z.number().int().min(1).max(20), reps: z.number().int().min(1).max(600), unit: z.enum(["reps", "s"]), rest: z.number().int().min(0).max(600), note: z.string().max(200) });
const template = z.object({ id: idSchema, name: textSchema(80), focus: z.enum(templateFocuses), minutes: z.number().int().min(5).max(240), mine: z.boolean(), edited: isoInstantSchema, exercises: z.array(exercise).max(30) });
const recommendation = z.object({
  id: idSchema, clientId: idSchema, templateId: idSchema, name: z.string(), mode: z.enum(["replace", "optional"]), day: z.number().int().min(0).max(6),
  message: z.string().max(300), sent: isoInstantSchema, status: z.enum(["waiting", "accepted", "declined", "withdrawn"]), decided: isoInstantSchema.nullable(),
});
const log = z.object({
  id: idSchema, clientId: idSchema, title: z.string(), at: isoInstantSchema, minutes: z.number().int(), session: z.number().int().nullable(),
  entries: z.array(z.object({ name: z.string(), sets: z.string(), highlight: z.string().nullable() })), comment: z.string().max(500), note: z.string().max(500), reviewed: z.boolean(),
});
const note = z.object({ id: idSchema, clientId: idSchema, text: textSchema(500), visibility: z.enum(noteVisibilities), at: isoInstantSchema });
const notification = z.object({ id: idSchema, group: z.enum(["bookings", "clients", "gym"]), icon: z.enum(["attendance", "group", "alert", "history", "check", "announcement", "info"]), title: z.string(), body: z.string(), at: isoInstantSchema, read: z.boolean(), href: z.string() });
const setLog = z.object({ weight: z.number().min(0).max(500), reps: z.number().int().min(1).max(600) });
const live = z.object({ bookingId: idSchema, templateId: idSchema, started: isoInstantSchema, sets: z.array(z.array(setLog)) });
const settings = z.object({ ...Object.fromEntries(settingKeys.map((k) => [k, z.boolean()])) as Record<(typeof settingKeys)[number], z.ZodBoolean>, quiet: z.boolean(), quietFrom: timeSchema, quietTo: timeSchema });

/**
 * What the trainer writes, stored with their user. Never the account state, username, shift hours, assigned
 * clients or sold packages: those are the owner's (`coaching`). `clients` and `packs` hold the demo portfolio only.
 */
export const trainerRecord = z.object({
  joined: isoDateSchema,
  hoursSet: z.boolean(),
  profile, week, settings,
  /** Assigned members asked to share their logs, and renewal reminders by package. */
  asked: z.array(idSchema).optional(), reminded: z.record(z.string(), isoInstantSchema).optional(),
  clients: z.array(client), packs: z.array(pack), bookings: z.array(booking), timeOff: z.array(timeOff), shifts: z.array(shift), corrections: z.array(correction),
  templates: z.array(template), recommendations: z.array(recommendation), logs: z.array(log), notes: z.array(note), notifications: z.array(notification),
  live: live.nullable(),
});
export type TrainerRecord = z.output<typeof trainerRecord>;
export type TrainerClient = z.output<typeof client>;
export type ClientPack = z.output<typeof pack>;
export type PackCategory = (typeof packCategories)[number];
export type TrainerBooking = z.output<typeof booking>;
export type BookingStatus = (typeof bookingStatuses)[number];
export type TimeRange = z.output<typeof range>;
export type TimeOff = z.output<typeof timeOff>;
export type Shift = z.output<typeof shift>;
export type TrainerTemplate = z.output<typeof template>;
export type TemplateExercise = z.output<typeof exercise>;
export type Recommendation = z.output<typeof recommendation>;
export type WorkoutLog = z.output<typeof log>;
export type TrainerNote = z.output<typeof note>;
export type TrainerNotification = z.output<typeof notification>;
export type SettingKey = (typeof settingKeys)[number];

/** A training package the gym sells. `price` is null until the owner sets it; trainers only read it (C-68, TR-2). */
export interface PackOffer { id: string; sessions: number; months: number; category: PackCategory; buddy: boolean; price: number | null }

const message = z.string().trim().max(300, { error: "Use at most 300 characters." });
const reason = z.string().trim().min(1, { error: "Choose a reason." }).max(300, { error: "Use at most 300 characters." });
const target = { id: idSchema };
export const profileInput = z.object({
  photo: z.string().max(200_000).regex(/^data:image\/jpeg;base64,/).nullable(),
  bio: z.string().trim().min(20, { error: "Write at least 20 characters about how you coach." }).max(300, { error: "Use at most 300 characters." }),
  specialisations: z.array(z.string().max(40)).min(1, { error: "Choose at least one." }).max(12),
  languages: z.array(z.string().max(40)).min(1, { error: "Choose at least one." }).max(12),
  experience: z.string().min(1, { error: "Choose your experience." }).max(40),
});
export const certificationInput = z.object({ name: textSchema(80, "Enter the certificate name."), issuer: textSchema(80, "Enter who issued it."), validUntil: isoDateSchema.nullable(), file: z.string().max(120).nullable() });
export const templateInput = z.object({ name: textSchema(80, "Name this template."), focus: template.shape.focus, minutes: template.shape.minutes, exercises: z.array(exercise).min(1, { error: "Add at least one exercise." }).max(30) });

export const trainerAction = z.discriminatedUnion("type", [
  // Set-up
  z.object({ type: z.literal("username"), username: usernameSchema }),
  z.object({ type: z.literal("profile"), value: profileInput }),
  z.object({ type: z.literal("certify"), value: certificationInput }),
  // Shift
  z.object({ type: z.literal("scan") }),
  z.object({ type: z.literal("correct"), date: isoDateSchema, kind: z.enum(correctionKinds), time: timeSchema, note: message }),
  // Hours
  z.object({ type: z.literal("hours"), day: z.number().int().min(0).max(6), ranges: z.array(range).max(4) }),
  z.object({ type: z.literal("leave"), from: isoDateSchema, to: isoDateSchema, reason: textSchema(120, "Add a reason for the owner.") }),
  z.object({ type: z.literal("withdraw-leave"), ...target }),
  // Bookings
  z.object({ type: z.literal("confirm"), ...target }),
  z.object({ type: z.literal("decline"), ...target, reason, message }),
  z.object({ type: z.literal("suggest"), ...target, times: z.array(isoInstantSchema).min(1, { error: "Choose at least one time." }).max(3), message }),
  z.object({ type: z.literal("cancel"), ...target, reason }),
  z.object({ type: z.literal("complete"), ...target }),
  z.object({ type: z.literal("no-show"), ...target }),
  z.object({ type: z.literal("review"), ...target }),
  // Clients
  z.object({ type: z.literal("note"), clientId: idSchema, text: textSchema(500, "Write a note first."), visibility: z.enum(noteVisibilities) }),
  z.object({ type: z.literal("remind"), packId: z.string() }),
  z.object({ type: z.literal("ask-share"), clientId: idSchema }),
  // Workouts
  z.object({ type: z.literal("template"), id: idSchema.nullable(), value: templateInput }),
  z.object({ type: z.literal("duplicate"), ...target }),
  z.object({ type: z.literal("recommend"), clientId: idSchema, templateId: idSchema, mode: recommendation.shape.mode, day: recommendation.shape.day, message }),
  z.object({ type: z.literal("recommendation-message"), ...target, message }),
  z.object({ type: z.literal("withdraw-recommendation"), ...target }),
  z.object({ type: z.literal("log"), ...target, comment: z.string().trim().max(500), note: z.string().trim().max(500) }),
  // Live session
  z.object({ type: z.literal("start"), ...target, templateId: idSchema }),
  z.object({ type: z.literal("set"), exercise: z.number().int().min(0).max(29), weight: setLog.shape.weight, reps: setLog.shape.reps }),
  z.object({ type: z.literal("finish") }),
  // Notifications and settings
  z.object({ type: z.literal("read"), id: idSchema.nullable() }),
  z.object({ type: z.literal("settings"), value: settings }),
]);
export type TrainerAction = z.input<typeof trainerAction>;

/** The owner's account states, once the invitation is accepted. */
export type TrainerStatus = Exclude<Coach["status"], "invited">;

export interface TrainerView extends Omit<TrainerRecord, "profile"> {
  /** Anything but "active" comes with the trainer's own profile and nothing else. */
  status: TrainerStatus;
  /** The set-up step to show, while the status is "setup_incomplete". */
  setup: "username" | "profile" | null;
  profile: TrainerRecord["profile"] & { username: string };
  /** Set by the owner. */
  shiftHours: TimeRange;
  name: string;
  email: string;
  gym: string;
  now: IsoInstant;
  offers: readonly PackOffer[];
  /** What "Add exercise" searches. */
  exercises: readonly TemplateExercise[];
}

export interface TrainerService {
  /** The signed-in trainer's own portal, by the owner's account state. FORBIDDEN for anyone else and for an account the owner has no record of. */
  read(gym: GymId): Promise<TrainerView>;
  /** Whether a username can still be chosen (C-69). Only during set-up. */
  usernameFree(gym: GymId, username: string): Promise<boolean>;
  /** Applies one action and returns the portal afterwards. */
  update(gym: GymId, action: TrainerAction): Promise<TrainerView>;
}
