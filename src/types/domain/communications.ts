// Announcements, in-app notifications and the email outbox (DATABASE-SCHEMA §10, NOTIFICATIONS).
// Contract-only in F2: demo services arrive with F10. No email or WhatsApp is ever sent in
// Phase 1A; outbox entries are only recorded (FRONTEND-DATA-STRATEGY §6).

import type { Audience, OutboxStatus } from "@/types/enums";
import type { AnnouncementId, GymId, IsoInstant, NotificationId, OutboxEntryId, UserId } from "@/types/primitives";

export interface Announcement {
  id: AnnouncementId;
  gymId: GymId;
  title: string;
  /** Plain text or limited markdown. */
  body: string;
  audience: Audience;
  publishAt: IsoInstant;
  expiresAt: IsoInstant | null;
  isPinned: boolean;
  createdBy: UserId;
  createdAt: IsoInstant;
}

/** An announcement as a reader sees it. */
export interface AnnouncementForReader extends Omit<Announcement, "createdBy"> {
  readAt: IsoInstant | null;
}

export interface Notification {
  id: NotificationId;
  gymId: GymId;
  recipientUserId: UserId;
  kind: string;
  title: string;
  body: string | null;
  /** App-relative path. */
  link: string | null;
  data: Record<string, unknown> | null;
  createdAt: IsoInstant;
  readAt: IsoInstant | null;
}

/** Queued email. Holds personal data: staff/system only, never shown to members. */
export interface OutboxEntry {
  id: OutboxEntryId;
  gymId: GymId;
  toEmail: string;
  template: string;
  payload: Record<string, unknown>;
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
  dedupeKey: string;
  createdAt: IsoInstant;
  sentAt: IsoInstant | null;
}
