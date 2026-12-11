// The strict record schemas (C-57, F2e) must describe exactly the records the demo stores: same
// fields, same types. If a record type changes and the schema doesn't (or the reverse), this fails
// to compile, so saved data and imports can't drift from the code.

import { describe, expect, it } from "vitest";
import type { z } from "zod";
import * as s from "@/services/mock/store/record-schemas";
import type { DemoData } from "@/services/mock/store/records";
import { generateDemoData } from "@/services/mock/seed/generate";
import type { IsoDate } from "@/types/primitives";

type Row<K extends keyof DemoData> = DemoData[K] extends readonly (infer R)[] ? R : DemoData[K];

/**
 * Each type is assignable to the other: a field missing, extra or of another type on either side
 * fails. (Exact equality can't compare a union of objects with an intersection of the same shape.)
 */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
/** Compiles only when the literal passed matches `Same<A, B>`; the check is at type level. */
const same = <A, B>(ok: Same<A, B>) => ok;

describe("record schemas match the record types", () => {
  it("is the same type, table by table", () => {
    same<z.output<typeof s.gymSchema>, DemoData["gym"]>(true);
    same<z.output<typeof s.settingsSchema>, DemoData["settings"]>(true);
    same<z.output<typeof s.hoursSchema>, Row<"hours">>(true);
    same<z.output<typeof s.overrideSchema>, Row<"overrides">>(true);
    same<z.output<typeof s.userSchema>, Row<"users">>(true);
    same<z.output<typeof s.staffSchema>, Row<"staff">>(true);
    same<z.output<typeof s.memberSchema>, Row<"members">>(true);
    same<z.output<typeof s.qrCredentialSchema>, Row<"qrCredentials">>(true);
    same<z.output<typeof s.planSchema>, Row<"plans">>(true);
    same<z.output<typeof s.planDiscountSchema>, Row<"planDiscounts">>(true);
    same<z.output<typeof s.membershipSchema>, Row<"memberships">>(true);
    same<z.output<typeof s.membershipAdjustmentSchema>, Row<"membershipAdjustments">>(true);
    same<z.output<typeof s.paymentSchema>, Row<"payments">>(true);
    same<z.output<typeof s.scanEventSchema>, Row<"scanEvents">>(true);
    same<z.output<typeof s.sessionSchema>, Row<"sessions">>(true);
    same<z.output<typeof s.dailyCreditSchema>, Row<"dailyCredits">>(true);
    same<z.output<typeof s.attendanceAdjustmentSchema>, Row<"attendanceAdjustments">>(true);
    same<z.output<typeof s.scannerDeviceSchema>, Row<"scannerDevices">>(true);
    same<z.output<typeof s.leadSchema>, Row<"leads">>(true);
    same<z.output<typeof s.leadActivitySchema>, Row<"leadActivities">>(true);
    same<z.output<typeof s.workoutCategorySchema>, Row<"workoutCategories">>(true);
    same<z.output<typeof s.exerciseSchema>, Row<"exercises">>(true);
    same<z.output<typeof s.workoutTemplateSchema>, Row<"workoutTemplates">>(true);
    same<z.output<typeof s.workoutPlanSchema>, Row<"workoutPlans">>(true);
    same<z.output<typeof s.workoutSessionSchema>, Row<"workoutSessions">>(true);
    same<z.output<typeof s.idempotencySchema>, Row<"idempotency">>(true);
    same<z.output<typeof s.demoDataSchema>, DemoData>(true);
    // The check isn't vacuous: a missing field or a different type is caught.
    same<{ a: string }, { a: string; b: number }>(false);
    same<{ a: string | null }, { a: string }>(false);
  });

  it.each(["2026-12-04", "2027-02-28", "2026-04-01"])("accepts the seed generated for %s unchanged", (today) => {
    const data = generateDemoData(today as IsoDate);
    const parsed = s.demoDataSchema.safeParse(data);
    expect(parsed.success ? [] : parsed.error.issues.slice(0, 5)).toEqual([]);
    // Checking never rewrites: what comes out is what went in.
    expect(parsed.data).toEqual(data);
  });
});
