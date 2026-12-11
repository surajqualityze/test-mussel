// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Full checking of demo data before it is accepted (C-57 E3, F2e). An import passes, in order:
//   1. size (≤ 2 MB, before parsing)   2. JSON   3. identity: a MuscleHub demo envelope of
//   exactly this schema and seed version (no migrations in Phase 1A)   4. every record against
//   the strict record schemas   5. integrity (unique ids, references, gym, counters)
//   6. the F2c business-rule invariants (`checkDemoInvariants`, unchanged) and the workout
//   invariants (`checkWorkoutInvariants`, C-65).
// It stops at the first stage that fails, reports every problem found there, and never repairs
// anything: invalid financial, membership or attendance records are refused, not adjusted.

import { z } from "zod";
import { DEMO_KIND, SCHEMA_VERSION, SEED_VERSION, type Envelope } from "./envelope";
import { checkIntegrity, type DemoProblem } from "./integrity";
import { checkDemoInvariants } from "./invariants";
import { checkWorkoutInvariants } from "./workout-invariants";
import { demoDataSchema } from "./record-schemas";
import type { DemoData } from "./records";

export type { DemoProblem } from "./integrity";

/** E3: the seed export is about 0.5 MB; 2 MB leaves room for heavy use and stays far below quota. */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
/** Enough to fix a file by hand; the count of the rest is still reported. */
export const MAX_REPORTED_PROBLEMS = 200;

export type ImportRejection = "too-large" | "not-json" | "not-demo" | "version" | "invalid";

export type DataCheck = { ok: true; data: DemoData } | { ok: false; problems: DemoProblem[]; total: number };
export type ImportCheck = { ok: true; envelope: Envelope } | { ok: false; reason: ImportRejection; problems: DemoProblem[]; total: number };

const reject = (reason: ImportRejection, problems: DemoProblem[]): ImportCheck => ({
  ok: false,
  reason,
  problems: problems.slice(0, MAX_REPORTED_PROBLEMS),
  total: problems.length,
});

/** `["payments", 12, "amount"]` → `payments[12].amount`. */
export function pathOf(path: readonly PropertyKey[]): string {
  return path.reduce<string>((out, key) => (typeof key === "number" ? `${out}[${key}]` : out ? `${out}.${String(key)}` : String(key)), "");
}

/** The rule cited at the end of an invariant message, e.g. `(MS-4)` → `MS-4`. */
const ruleIn = (message: string) => /\(([A-Z]{1,3}-\d+(?:\/\d+)?)\)\s*$/.exec(message)?.[1];

/**
 * Checks a whole dataset: strict records, then integrity, then the business-rule invariants.
 * Used for imports, for saved data on demand ("Check data now"), and after every service test.
 */
export function validateDemoData(value: unknown): DataCheck {
  const records = demoDataSchema.safeParse(value);
  if (!records.success) {
    const problems = records.error.issues.map((i) => ({ path: pathOf(i.path), message: i.message }));
    return { ok: false, problems: problems.slice(0, MAX_REPORTED_PROBLEMS), total: problems.length };
  }
  const data = records.data;
  const integrity = checkIntegrity(data);
  if (integrity.length > 0) return { ok: false, problems: integrity.slice(0, MAX_REPORTED_PROBLEMS), total: integrity.length };
  let invariants: DemoProblem[];
  try {
    invariants = [...checkDemoInvariants(data), ...checkWorkoutInvariants(data)].map((message) => {
      const rule = ruleIn(message);
      return rule ? { path: "", message, rule } : { path: "", message };
    });
  } catch (error) {
    // The rules assume consistent data; if they still can't run, the data is refused, not guessed at.
    invariants = [{ path: "", message: `the business rules couldn't be checked: ${error instanceof Error ? error.message : String(error)}` }];
  }
  if (invariants.length > 0) return { ok: false, problems: invariants.slice(0, MAX_REPORTED_PROBLEMS), total: invariants.length };
  return { ok: true, data };
}

const envelopeShape = z.strictObject({
  kind: z.literal(DEMO_KIND),
  schemaVersion: z.number().int(),
  seedVersion: z.number().int(),
  createdAt: z.iso.datetime({ offset: true }),
  revision: z.number().int().min(0),
  data: z.unknown(),
});

/** Checks an exported file before anything is saved. Never throws. */
export function validateDemoImport(text: string): ImportCheck {
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_IMPORT_BYTES) {
    return reject("too-large", [{ path: "", message: `the file is ${(bytes / 1024 / 1024).toFixed(1)} MB; the limit is ${MAX_IMPORT_BYTES / 1024 / 1024} MB` }]);
  }
  let json: unknown;
  // JSON.parse keeps a "__proto__" key as plain data, but copying it later would set a prototype
  // or drop it silently. Either is a quiet change to the file, so such a file is refused instead.
  let prototypeKey = false;
  try {
    json = JSON.parse(text, (k, v: unknown) => {
      if (k === "__proto__") prototypeKey = true;
      return v;
    });
  } catch {
    return reject("not-json", [{ path: "", message: "the file isn't valid JSON" }]);
  }
  if (prototypeKey) return reject("invalid", [{ path: "", message: 'the file contains a "__proto__" key, which demo data never has' }]);
  if (typeof json !== "object" || json === null || Array.isArray(json) || (json as { kind?: unknown }).kind !== DEMO_KIND) {
    return reject("not-demo", [{ path: "kind", message: `this isn't a MuscleHub demo data file (expected kind "${DEMO_KIND}")` }]);
  }
  const versions = json as { schemaVersion?: unknown; seedVersion?: unknown };
  if (versions.schemaVersion !== SCHEMA_VERSION || versions.seedVersion !== SEED_VERSION) {
    return reject("version", [
      {
        path: "",
        message:
          `made by demo data schema ${String(versions.schemaVersion)} / seed ${String(versions.seedVersion)}; ` +
          `this demo needs schema ${SCHEMA_VERSION} / seed ${SEED_VERSION}. Older or newer files can't be imported (no migrations in Phase 1A).`,
      },
    ]);
  }
  const envelope = envelopeShape.safeParse(json);
  if (!envelope.success) return reject("invalid", envelope.error.issues.map((i) => ({ path: pathOf(i.path), message: i.message })));
  const data = validateDemoData(envelope.data.data);
  if (!data.ok) return { ok: false, reason: "invalid", problems: data.problems, total: data.total };
  return { ok: true, envelope: { ...envelope.data, kind: DEMO_KIND, data: data.data } };
}
