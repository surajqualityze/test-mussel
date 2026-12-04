// NotificationsService (announcements, in-app notifications, outbox; NOTIFICATIONS).
// CONTRACT ONLY in F2: no demo implementation until F10 (C-49). No email or WhatsApp is sent in
// Phase 1A.

import { z } from "zod";
import { audiences } from "@/types/enums";
import type { Announcement, AnnouncementForReader, Notification, OutboxEntry } from "@/types/domain/communications";
import type { GymId } from "@/types/primitives";
import { announcementIdSchema, isoInstantSchema, notificationIdSchema, textSchema, type Page, type PageRequest, type Unsubscribe } from "./common";

/** NOTIFICATIONS §8: title 3–80, body ≤ 2000, expiry after publish. (publish ≥ now − 5 min is a service check.) */
export const announcementSchema = z
  .object({
    id: announcementIdSchema.optional(),
    title: textSchema(3, 80, "Title"),
    body: textSchema(1, 2000, "Message"),
    audience: z.enum(audiences),
    publishAt: isoInstantSchema,
    expiresAt: isoInstantSchema.nullable(),
    isPinned: z.boolean().default(false),
  })
  .refine((a) => a.expiresAt === null || Date.parse(a.expiresAt) > Date.parse(a.publishAt), {
    error: "The end must be after the publish time.",
    path: ["expiresAt"],
  });
export type AnnouncementInput = z.output<typeof announcementSchema>;

export const markReadSchema = z.object({ notificationIds: z.array(notificationIdSchema).min(1).max(100) });
export type MarkReadInput = z.output<typeof markReadSchema>;

export interface NotificationsService {
  /** Staff list (`announcements.manage`). */
  announcements(gymId: GymId): Promise<Announcement[]>;
  saveAnnouncement(gymId: GymId, input: AnnouncementInput): Promise<Announcement>;
  /** What the signed-in reader can see now. */
  myAnnouncements(gymId: GymId): Promise<AnnouncementForReader[]>;
  myNotifications(gymId: GymId, page: PageRequest): Promise<Page<Notification>>;
  markRead(gymId: GymId, input: MarkReadInput): Promise<void>;
  subscribe(gymId: GymId, onNotification: (n: Notification) => void): Unsubscribe;
  /** Staff/dev view of queued emails. */
  outbox(gymId: GymId, page: PageRequest): Promise<Page<OutboxEntry>>;
}
