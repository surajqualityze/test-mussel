import { describe, expect, it } from "vitest";
import * as enums from "@/types/enums";
import { permissionKeys } from "@/lib/permissions/keys";

// Verbatim copy of DATABASE-SCHEMA §2. The spec is local-only, so the test carries its own copy;
// when the spec changes, update this block and the enums together.
const SCHEMA_ENUMS = `
app_role            : owner | receptionist | trainer
member_status       : active | inactive
invite_status       : not_invited | invited | accepted
duration_unit       : month | day
discount_kind       : percent | amount
adjustment_kind     : freeze | freeze_end_early | extension | shift | cancel | plan_change
payment_kind        : payment | refund | reversal | waiver
payment_method      : cash | upi | bank_transfer | other
scan_method         : qr | manual_search
scan_result         : checked_in | already_inside | checked_out | duplicate_ignored
                    | invalid_qr | qr_revoked | member_inactive | no_membership
                    | membership_upcoming | membership_expired | membership_frozen
                    | outside_hours | gym_closed | forbidden
checkin_source      : qr | manual_search | correction
checkout_source     : scanner_staff | manual_staff | system_auto | correction
session_status      : open | completed | auto_closed | voided
attendance_adj_kind : add_session | edit_times | close | void
difficulty          : beginner | intermediate | advanced
workout_status      : in_progress | completed | abandoned
pr_kind             : heaviest_weight | best_e1rm
lead_source         : website | walk_in | phone | whatsapp | referral | social | other
lead_type           : enquiry | free_trial
lead_status         : new | contacted | trial_scheduled | trial_done | converted | lost
audience            : all_members | staff | everyone
outbox_status       : queued | sending | sent | failed
`;

function parseSpec(text: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  let current = "";
  for (const line of text.split("\n")) {
    const named = /^(\w+)\s*:(.*)$/.exec(line);
    const rest = named ? named[2] : line;
    if (named) current = named[1];
    if (!current) continue;
    out[current] = [...(out[current] ?? []), ...rest.split("|").map((s) => s.trim()).filter(Boolean)];
  }
  return out;
}

const CODE: Record<string, readonly string[]> = {
  app_role: enums.appRoles,
  member_status: enums.memberStatuses,
  invite_status: enums.inviteStatuses,
  duration_unit: enums.durationUnits,
  discount_kind: enums.discountKinds,
  adjustment_kind: enums.adjustmentKinds,
  payment_kind: enums.paymentKinds,
  payment_method: enums.paymentMethods,
  scan_method: enums.scanMethods,
  scan_result: enums.scanResults,
  checkin_source: enums.checkinSources,
  checkout_source: enums.checkoutSources,
  session_status: enums.sessionStatuses,
  attendance_adj_kind: enums.attendanceAdjustmentKinds,
  difficulty: enums.difficulties,
  workout_status: enums.workoutStatuses,
  pr_kind: enums.prKinds,
  lead_source: enums.leadSources,
  lead_type: enums.leadTypes,
  lead_status: enums.leadStatuses,
  audience: enums.audiences,
  outbox_status: enums.outboxStatuses,
};

describe("enums match DATABASE-SCHEMA §2", () => {
  const spec = parseSpec(SCHEMA_ENUMS);
  it("covers every schema enum", () => expect(Object.keys(CODE).sort()).toEqual(Object.keys(spec).sort()));
  it.each(Object.keys(spec))("%s", (name) => expect([...CODE[name]]).toEqual(spec[name]));

  it("lists membership statuses in the derivation order (DATABASE-SCHEMA §5)", () => {
    expect(enums.membershipStatuses).toEqual(["cancelled", "upcoming", "frozen", "active", "grace", "expired"]);
    expect(enums.admittingStatuses).toEqual(["active", "grace"]);
  });
});

// Verbatim keys from AUTHORIZATION-AND-PERMISSIONS §3, in table order.
const SPEC_PERMISSIONS = `
members.view members.create members.edit members.view_staff_notes members.deactivate members.anonymize members.invite
members.export qr.print qr.regenerate
memberships.view memberships.sell memberships.renew memberships.discount_preset membership.discount.custom
memberships.freeze memberships.freeze_override_limits memberships.extend memberships.cancel memberships.backdate_start plans.manage
payments.create payments.view_member payments.view_all payments.backdate payments.overpay payments.refund payments.reverse
payments.waive payments.print_receipt
attendance.scan attendance.override attendance.view attendance.correct_today attendance.correct_past attendance.export
attendance.analytics
exercises.manage templates.manage workout_plans.assign workouts.view body_metrics.record body_metrics.view progress_photos.view
dashboard.operational dashboard.financial reports.financial reports.operational expenses.manage leads.view leads.manage
leads.export announcements.manage settings.manage staff.manage audit.view
`;

describe("permission keys match AUTHORIZATION-AND-PERMISSIONS §3", () => {
  it("lists every key once, in the spec's order", () => {
    expect([...permissionKeys]).toEqual(SPEC_PERMISSIONS.trim().split(/\s+/));
    expect(new Set(permissionKeys).size).toBe(permissionKeys.length);
  });
});
