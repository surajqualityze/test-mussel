// Worked examples for attendance rules (QR-ATTENDANCE), shared with later contract tests.
// Hours: Mon–Sat 06:00–22:00, Sunday closed; check-in from 15 minutes early (A-05).
// Times are gym-local (Asia/Kolkata). `source`: spec item or derived boundary case.

type Example<T> = T & { source: string };

/** BR-7 window on Friday 4 Dec 2026 and Sunday 6 Dec 2026. */
export const windowExamples: Example<{ date: string; time: string; result: "open" | "outside_hours" | "gym_closed" }>[] = [
  { date: "2026-12-04", time: "05:44:59", result: "outside_hours", source: "boundary: 1 s before the early window" },
  { date: "2026-12-04", time: "05:45:00", result: "open", source: "A-05: 15 minutes before opening" },
  { date: "2026-12-04", time: "21:59:59", result: "open", source: "boundary: 1 s before closing" },
  { date: "2026-12-04", time: "22:00:00", result: "outside_hours", source: "BR-7: closes_at is exclusive" },
  { date: "2026-12-06", time: "10:00:00", result: "gym_closed", source: "A-07: Sunday closed" },
];

/** BR-5 with the 60 s window (C-05, C-52). Seconds after the previous non-duplicate outcome. */
export const duplicateExamples: Example<{ after: number; duplicate: boolean }>[] = [
  { after: 0, duplicate: true, source: "two tablets at once" },
  { after: 59.999, duplicate: true, source: "boundary: just inside the window" },
  { after: 60, duplicate: false, source: "C-52: exactly 60 s is not a duplicate" },
  { after: 61, duplicate: false, source: "QR-ATTENDANCE §10: 61 s → already_inside" },
];

/** AC-ATT-07: grace 3 on a membership ending Mon 30 Nov 2026; scans at 10:00. */
export const graceScanExamples: Example<{ date: string; graceDays: number; result: string }>[] = [
  { date: "2026-11-30", graceDays: 0, result: "checked_in", source: "QR-ATTENDANCE §10: valid through the end date" },
  { date: "2026-12-01", graceDays: 0, result: "membership_expired", source: "AC-ATT-06 (grace 0)" },
  { date: "2026-12-02", graceDays: 3, result: "checked_in", source: "AC-ATT-07: 2 days past, grace 3 → admitted" },
  { date: "2026-12-04", graceDays: 3, result: "membership_expired", source: "AC-ATT-07: 4 days past → rejected" },
];

/** BR-10, A-06, A-07: when an open session closes automatically. */
export const autoCheckoutExamples: Example<{ date: string; checkIn: string; closesAt: string | null; closesLocal: string }>[] = [
  { date: "2026-12-04", checkIn: "07:42", closesAt: "22:00", closesLocal: "22:00:00", source: "A-06: configured closing time" },
  { date: "2026-12-06", checkIn: "10:00", closesAt: null, closesLocal: "23:59:59", source: "A-07: closed day" },
  { date: "2026-12-04", checkIn: "22:10", closesAt: "22:00", closesLocal: "23:59:59", source: "§10: override after closing" },
  { date: "2026-12-04", checkIn: "19:00", closesAt: "18:00", closesLocal: "23:59:59", source: "§10: closing moved earlier than a check-in" },
  { date: "2026-12-04", checkIn: "17:00", closesAt: "18:00", closesLocal: "18:00:00", source: "§10: closing moved earlier, check-in before it" },
];
