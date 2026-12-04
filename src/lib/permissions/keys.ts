// Permission keys (AUTHORIZATION-AND-PERMISSIONS §3). The role → key matrix is added with the
// demo permissions service (F2b, `src/lib/permissions/matrix.ts`).
// In Phase 1A permission checks only shape the UI; the database enforces them from Phase 1B.
// tests/unit/contracts/permissions.test.ts compares this list with a copy of the spec.

export const permissionKeys = [
  // Members and QR
  "members.view",
  "members.create",
  "members.edit",
  "members.view_staff_notes",
  "members.deactivate",
  "members.anonymize",
  "members.invite",
  "members.export",
  "qr.print",
  "qr.regenerate",
  // Memberships and plans
  "memberships.view",
  "memberships.sell",
  "memberships.renew",
  "memberships.discount_preset",
  "membership.discount.custom",
  "memberships.freeze",
  "memberships.freeze_override_limits",
  "memberships.extend",
  "memberships.cancel",
  "memberships.backdate_start",
  "plans.manage",
  // Payments
  "payments.create",
  "payments.view_member",
  "payments.view_all",
  "payments.backdate",
  "payments.overpay",
  "payments.refund",
  "payments.reverse",
  "payments.waive",
  "payments.print_receipt",
  // Attendance
  "attendance.scan",
  "attendance.override",
  "attendance.view",
  "attendance.correct_today",
  "attendance.correct_past",
  "attendance.export",
  "attendance.analytics",
  // Workouts and progress
  "exercises.manage",
  "templates.manage",
  "workout_plans.assign",
  "workouts.view",
  "body_metrics.record",
  "body_metrics.view",
  "progress_photos.view",
  // Business, content, system
  "dashboard.operational",
  "dashboard.financial",
  "reports.financial",
  "reports.operational",
  "expenses.manage",
  "leads.view",
  "leads.manage",
  "leads.export",
  "announcements.manage",
  "settings.manage",
  "staff.manage",
  "audit.view",
] as const;

export type PermissionKey = (typeof permissionKeys)[number];
