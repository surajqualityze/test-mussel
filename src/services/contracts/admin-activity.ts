import type { GymId, IsoDate, IsoInstant, PaymentId } from "@/types/primitives";

import type { AppRole } from "@/types/enums";

/** What the desk bell reports. An owner can switch each one off for themselves. */
export const noticeGroups = ["Memberships", "Payments", "Leads", "Attendance", "Requests"] as const;
export type NoticeGroup = (typeof noticeGroups)[number];

export type ActivityFields = Record<string, string | number | null>;
export interface AdminActivity {
  key: string;
  group: string;
  action: string;
  actor: string;
  /** The actor's role at the desk; null for the system and for members. */
  role: AppRole | null;
  record: string;
  at: IsoInstant;
  reason?: string | null;
  before?: ActivityFields;
  after?: ActivityFields;
}

export interface DeskNotice {
  key: string;
  group: NoticeGroup;
  /** The gym day it belongs to. */
  day: IsoDate;
  heading: string;
  message: string;
  href: string;
  read: boolean;
}

export interface ActivityService {
  checked(gym: GymId): Promise<PaymentId[]>;
  reconcile(gym: GymId, ids: PaymentId[]): Promise<void>;
  recordExport(gym: GymId, name: string): Promise<void>;
  history(gym: GymId): Promise<AdminActivity[]>;
  notices(gym: GymId): Promise<DeskNotice[]>;
  read(gym: GymId, keys: string[], unread?: boolean): Promise<void>;
  /** The groups the caller has switched off. */
  muted(gym: GymId): Promise<NoticeGroup[]>;
  mute(gym: GymId, groups: NoticeGroup[]): Promise<void>;
}
