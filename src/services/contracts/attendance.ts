import type { AttendanceSessionId } from "@/types/primitives";
// AttendanceService (`attendance_scan/check_in/check_out/correct`, live updates; QR-ATTENDANCE,
// API-ARCHITECTURE §1 Attendance). Scan and check-in return a ScanOutcome: rejections are
// outcomes, not errors. In Phase 1A the state machine runs in the browser for the UI only.

import { z } from "zod";
import { sessionStatuses } from "@/types/enums";
import type { AttendanceSession, InsideNow, LiveAttendanceEvent, RecentScan, ScanOutcome, SessionListRow } from "@/types/domain/attendance";
import type { GymId, IsoDate } from "@/types/primitives";
import {
  attendanceSessionIdSchema,
  daysFrom,
  idempotencyKeySchema,
  isoDateSchema,
  isoInstantSchema,
  memberIdSchema,
  reasonSchema,
  scannerDeviceIdSchema,
  type Page,
  type PageRequest,
  type Unsubscribe,
} from "./common";

/** `mh1_` + 43 base64url characters, checked before sending (QR-ATTENDANCE §8). */
export const QR_TOKEN_PATTERN = /^mh1_[A-Za-z0-9_-]{43}$/;
export const qrTokenSchema = z.string().regex(QR_TOKEN_PATTERN, { error: "This isn't a MuscleHub member QR." }).brand<"QrToken">();

export const scanSchema = z.object({
  token: qrTokenSchema,
  deviceId: scannerDeviceIdSchema.nullish().transform((v) => v ?? null),
  /** One per decoded scan; a retry resends it, so a slow network can't double check-in. */
  requestId: idempotencyKeySchema,
});
export type ScanInput = z.output<typeof scanSchema>;

/** Manual search check-in; with `overrideReason` it is an override (`attendance.override`, BR-9). */
export const checkInSchema = z.object({
  memberId: memberIdSchema,
  overrideReason: reasonSchema(5, 300).nullish().transform((v) => v ?? null),
  deviceId: scannerDeviceIdSchema.nullish().transform((v) => v ?? null),
  requestId: idempotencyKeySchema,
});
export type CheckInInput = z.output<typeof checkInSchema>;

/** Staff check-out only; `system_auto` and `correction` are never sent by a client (C-25). */
export const checkOutSchema = z.object({
  sessionId: attendanceSessionIdSchema,
  source: z.enum(["scanner_staff", "manual_staff"]),
});
export type CheckOutInput = z.output<typeof checkOutSchema>;

const timesInOrder = (v: { checkInAt: string; checkOutAt: string | null }) =>
  v.checkOutAt === null || Date.parse(v.checkOutAt) > Date.parse(v.checkInAt);
const timesError = { error: "Check-out must be after check-in.", path: ["checkOutAt"] };

/** QR-ATTENDANCE §3.6: add a missed visit, edit times, close or void. A reason is always required. */
export const attendanceCorrectionSchema = z.object({
  reason: reasonSchema(),
  change: z.discriminatedUnion("kind", [
    z
      .object({
        kind: z.literal("add_session"),
        memberId: memberIdSchema,
        gymDate: isoDateSchema,
        checkInAt: isoInstantSchema,
        checkOutAt: isoInstantSchema.nullable(),
      })
      .refine(timesInOrder, timesError),
    z
      .object({
        kind: z.literal("edit_times"),
        sessionId: attendanceSessionIdSchema,
        checkInAt: isoInstantSchema,
        checkOutAt: isoInstantSchema.nullable(),
      })
      .refine(timesInOrder, timesError),
    z.object({ kind: z.literal("close"), sessionId: attendanceSessionIdSchema, checkOutAt: isoInstantSchema }),
    z.object({ kind: z.literal("void"), sessionId: attendanceSessionIdSchema }),
  ]),
});
export type AttendanceCorrectionInput = z.output<typeof attendanceCorrectionSchema>;

/**
 * QR-ATTENDANCE §8: a correction's gym date is ≤ today and > today − 90. (Earlier than today needs
 * `attendance.correct_past`; "within the gym day", "≤ now" and "no overlap" are service checks.)
 */
export const correctionDateWindow = (gymDate: IsoDate, today: IsoDate) =>
  gymDate <= today && gymDate > daysFrom(today, -90);

export const sessionFilterSchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
  memberId: memberIdSchema.optional(),
  status: z.enum(sessionStatuses).optional(),
  source: z.enum(["qr", "manual_search", "correction"]).optional(),
  overrideOnly: z.boolean().default(false),
});
export type SessionFilter = z.output<typeof sessionFilterSchema>;

export interface AttendanceService {
  /** QR path. Never throws for a rejected member: see `ScanOutcome.result`. */
  scan(gymId: GymId, input: ScanInput): Promise<ScanOutcome>;
  /** Manual search path and override path; same state machine. */
  checkIn(gymId: GymId, input: CheckInInput): Promise<ScanOutcome>;
  /** SESSION_NOT_OPEN when already closed (double tap, two devices). */
  checkOut(gymId: GymId, input: CheckOutInput): Promise<AttendanceSession>;
  /** `attendance.correct_today` / `attendance.correct_past`. */
  correct(gymId: GymId, input: AttendanceCorrectionInput): Promise<AttendanceSession>;
  listSessions(gymId: GymId, filter: SessionFilter, page: PageRequest): Promise<Page<SessionListRow>>;
  currentlyInside(gymId: GymId): Promise<InsideNow[]>;
  /** Today's desk activity, newest first: scans (refused ones included) and check-outs. */
  recentScans(gymId: GymId, limit: number): Promise<RecentScan[]>;
  /** Phase 1A: other tabs of this browser. Phase 1B: Supabase Realtime. */
  subscribeLive(gymId: GymId, onEvent: (event: LiveAttendanceEvent) => void): Unsubscribe;
}

/** Local-only reception simulation. The staff scanner contract remains separate. */
export interface DemoReception {
  demoPhone(gym: GymId): Promise<{pending:boolean; revision:number}>;
  simulatePhoneChange(gym: GymId, action:"new" | "verify"): Promise<void>;
  issueDemoPass(gym: GymId, session: AttendanceSessionId | null): Promise<{id:string;issued:number}>;
  simulateReception(gym: GymId, id:string): Promise<"entered" | "inside" | "denied" | "left" | "duplicate_ignored">;
}
