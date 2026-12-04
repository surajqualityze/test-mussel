import { describe, expect, it } from "vitest";
import { permissionKeys, type PermissionKey } from "@/lib/permissions/keys";
import { can, permissionsFor, roleMatrix } from "@/lib/permissions/matrix";

// A copy of AUTHORIZATION-AND-PERMISSIONS §3, Owner and Receptionist columns. "A"/"S" grants
// (trainer-assigned, member-self) are not role grants and appear as ✗ here; the trainer column
// is Phase 2 and grants nothing yet.
const SPEC = `
members.view                    ✓ ✓
members.create                  ✓ ✓
members.edit                    ✓ ✓
members.view_staff_notes        ✓ ✓
members.deactivate              ✓ ✗
members.anonymize               ✓ ✗
members.invite                  ✓ ✓
members.export                  ✓ ✗
qr.print                        ✓ ✓
qr.regenerate                   ✓ ✓
memberships.view                ✓ ✓
memberships.sell                ✓ ✓
memberships.renew               ✓ ✓
memberships.discount_preset     ✓ ✓
membership.discount.custom      ✓ ✗
memberships.freeze              ✓ ✓
memberships.freeze_override_limits ✓ ✗
memberships.extend              ✓ ✗
memberships.cancel              ✓ ✗
memberships.backdate_start      ✓ ✗
plans.manage                    ✓ ✗
payments.create                 ✓ ✓
payments.view_member            ✓ ✓
payments.view_all               ✓ ✗
payments.backdate               ✓ ✗
payments.overpay                ✓ ✗
payments.refund                 ✓ ✗
payments.reverse                ✓ ✗
payments.waive                  ✓ ✗
payments.print_receipt          ✓ ✓
attendance.scan                 ✓ ✓
attendance.override             ✓ ✓
attendance.view                 ✓ ✓
attendance.correct_today        ✓ ✓
attendance.correct_past         ✓ ✗
attendance.export               ✓ ✗
attendance.analytics            ✓ ✓
exercises.manage                ✓ ✗
templates.manage                ✓ ✗
workout_plans.assign            ✓ ✗
workouts.view                   ✓ ✗
body_metrics.record             ✓ ✓
body_metrics.view               ✓ ✓
progress_photos.view            ✗ ✗
dashboard.operational           ✓ ✓
dashboard.financial             ✓ ✗
reports.financial               ✓ ✗
reports.operational             ✓ ✓
expenses.manage                 ✓ ✗
leads.view                      ✓ ✓
leads.manage                    ✓ ✓
leads.export                    ✓ ✗
announcements.manage            ✓ ✗
settings.manage                 ✓ ✗
staff.manage                    ✓ ✗
audit.view                      ✓ ✗
`;

const rows = SPEC.trim()
  .split("\n")
  .map((line) => line.trim().split(/\s+/) as [PermissionKey, string, string]);

describe("permission matrix (AUTHORIZATION §3)", () => {
  it("covers every permission key exactly once", () => {
    expect(rows.map((r) => r[0]).sort()).toEqual([...permissionKeys].sort());
  });
  it.each(rows)("%s: owner %s, receptionist %s", (key, owner, desk) => {
    expect(can(["owner"], key)).toBe(owner === "✓");
    expect(can(["receptionist"], key)).toBe(desk === "✓");
    expect(can(["trainer"], key)).toBe(false);
  });
  it("progress photos stay private even from the owner", () => expect(can(["owner"], "progress_photos.view")).toBe(false));
  it("unions several roles and returns keys in catalogue order", () => {
    expect(permissionsFor(["receptionist", "owner"])).toEqual(roleMatrix.owner);
    expect(permissionsFor([])).toEqual([]);
  });
});
