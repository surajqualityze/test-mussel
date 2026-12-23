// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The saved form of demo data (FRONTEND-DATA-STRATEGY §4). `kind` makes an exported file
// self-identifying. `readEnvelope` checks the structure, and on first load every record too
// (C-57 E4); imports get the full check in `validate-import.ts`.

import { z } from "zod";
import type { DemoData } from "./records";
import { demoTables } from "./records";
import { demoDataSchema } from "./record-schemas";

/**
 * Bump when the stored shape changes; old saved data is then rebuilt from the seed (no migrations
 * in Phase 1A). 2: the five workout tables (C-65).
 */
export const SCHEMA_VERSION = 2;
/**
 * Bump when the seed data changes. 2: membership, payment and attendance history (C-52).
 * 3: the workout library, templates and Member A's plan (C-65). With schema 2, saved schema 1 /
 * seed 2 data is rebuilt once, with the "new version" notice.
 */
export const SEED_VERSION = 3;

export const DEMO_KIND = "musclehub-demo";

const tableShape = Object.fromEntries(demoTables.map((t) => [t, z.array(z.record(z.string(), z.unknown()))])) as Record<
  (typeof demoTables)[number],
  z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>>
>;

const dataSchema = z.object({
  gym: z.object({ id: z.string(), slug: z.string() }).loose(),
  settings: z.object({ gymId: z.string() }).loose(),
  counters: z.record(z.string(), z.number().int().min(0)),
  coaching: z.record(z.string(), z.unknown()).optional(),
  expenseBook: z.record(z.string(), z.unknown()).optional(),
  ...tableShape,
});

export const envelopeSchema = z.object({
  kind: z.literal(DEMO_KIND),
  schemaVersion: z.number().int(),
  seedVersion: z.number().int(),
  createdAt: z.string(),
  /** Increases on every write; lets other tabs ignore stale notifications. */
  revision: z.number().int().min(0),
  data: dataSchema,
});

export interface Envelope {
  kind: typeof DEMO_KIND;
  schemaVersion: number;
  seedVersion: number;
  createdAt: string;
  revision: number;
  data: DemoData;
}

export type EnvelopeCheck =
  | { ok: true; envelope: Envelope }
  | { ok: false; reason: "missing" | "corrupt" | "version" };

/**
 * Parses saved text. Never throws: anything unusable is reported so the store can reseed.
 * `"structure"` checks the envelope and that every table is there: enough for re-reads during
 * writes and cross-tab reloads, whose data our own code just wrote. `"records"` also checks every
 * record against the strict record schemas, as on first load in a tab (C-57 E4).
 */
export function readEnvelope(text: string | null, level: "structure" | "records" = "structure"): EnvelopeCheck {
  if (text === null) return { ok: false, reason: "missing" };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "corrupt" };
  }
  const parsed = envelopeSchema.safeParse(json);
  if (!parsed.success) {
    const versioned = z.object({ kind: z.literal(DEMO_KIND), schemaVersion: z.number(), seedVersion: z.number() }).safeParse(json);
    const outdated = versioned.success && (versioned.data.schemaVersion !== SCHEMA_VERSION || versioned.data.seedVersion !== SEED_VERSION);
    return { ok: false, reason: outdated ? "version" : "corrupt" };
  }
  if (parsed.data.schemaVersion !== SCHEMA_VERSION || parsed.data.seedVersion !== SEED_VERSION) return { ok: false, reason: "version" };
  if (level === "records" && !demoDataSchema.safeParse(parsed.data.data).success) return { ok: false, reason: "corrupt" };
  return { ok: true, envelope: parsed.data as unknown as Envelope };
}
