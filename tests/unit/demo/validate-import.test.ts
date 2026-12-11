// Import checking (C-57 E3, F2e.1). Every case starts from a valid export of the seed and breaks
// one thing. Each must be refused with a useful path and message, and must never change what is
// saved, in this tab or any other.

import { describe, expect, it, vi } from "vitest";
import { createDemoStore, type TabChannel } from "@/services/mock/store/demo-store";
import { SCHEMA_VERSION, SEED_VERSION } from "@/services/mock/store/envelope";
import { generateDemoData } from "@/services/mock/seed/generate";
import { demoKey, memoryStorage } from "@/services/mock/store/storage";
import { MAX_IMPORT_BYTES, validateDemoImport, type ImportRejection } from "@/services/mock/store/validate-import";
import type { DemoData } from "@/services/mock/store/records";
import type { IsoDate } from "@/types/primitives";
import { demo, gymId, key } from "../services/helpers";

const today = "2026-12-04" as IsoDate;
const OTHER = "99999999-9999-4999-8999-999999999999";

function store() {
  const storage = memoryStorage();
  const channel: TabChannel = { post: vi.fn(), close: vi.fn() };
  const s = createDemoStore({ storage, channel, seed: () => generateDemoData(today), now: () => "2026-12-04T05:00:00.000Z" });
  s.getSnapshot();
  return { storage, channel, store: s };
}

/** A valid exported file, as an object we can break. */
const exported = () => JSON.parse(store().store.exportJson()) as { data: DemoData } & Record<string, unknown>;

type Data = DemoData & Record<string, unknown>;
const breakData = (change: (d: Data) => void) => {
  const file = exported();
  change(file.data as Data);
  return JSON.stringify(file);
};

const firstOf = <T,>(rows: T[], ok: (r: T) => boolean) => rows.find(ok)!;

/** [name, file text, expected reason, a problem whose path or message matches]. */
const cases: [string, () => string, ImportRejection, RegExp][] = [
  // The file itself.
  ["a file over 2 MB", () => JSON.stringify({ ...exported(), padding: "x".repeat(MAX_IMPORT_BYTES) }), "too-large", /limit is 2 MB/],
  ["text that isn't JSON", () => "{ not json", "not-json", /isn't valid JSON/],
  ["a JSON array", () => "[]", "not-demo", /isn't a MuscleHub demo/],
  ["JSON null", () => "null", "not-demo", /isn't a MuscleHub demo/],
  ["another app's file", () => JSON.stringify({ ...exported(), kind: "something-else" }), "not-demo", /expected kind/],
  ["an older schema version", () => JSON.stringify({ ...exported(), schemaVersion: SCHEMA_VERSION - 1 }), "version", /made by demo data schema 1 \/ seed 3; this demo needs schema 2 \/ seed 3/],
  ["a newer seed version", () => JSON.stringify({ ...exported(), seedVersion: SEED_VERSION + 1 }), "version", /no migrations/],
  // An export made before workouts (F4.2.1: schema 1 / seed 2) is refused, naming both versions (C-65).
  ["an export from before workouts", () => JSON.stringify({ ...exported(), schemaVersion: 1, seedVersion: 2 }), "version", /made by demo data schema 1 \/ seed 2; this demo needs schema 2 \/ seed 3\. .*no migrations/],
  ["an extra envelope field", () => JSON.stringify({ ...exported(), extra: true }), "invalid", /extra|Unrecognized/i],
  ["a missing revision", () => JSON.stringify({ ...exported(), revision: undefined }), "invalid", /^revision$/],
  // Records.
  ["a missing table", () => breakData((d) => delete (d as Partial<Data>).sessions), "invalid", /^sessions$/],
  ["an unknown field on a member", () => breakData((d) => Object.assign(d.members[0], { hacked: true })), "invalid", /^members\[0\]$/],
  ["a fractional amount", () => breakData((d) => void ((d.payments[0] as { amount: number }).amount = 1000.5)), "invalid", /^payments\[0\]\.amount$/],
  ["a negative price", () => breakData((d) => void ((d.memberships[0] as { finalPrice: number }).finalPrice = -1)), "invalid", /^memberships\[0\]\.finalPrice$/],
  ["an impossible date", () => breakData((d) => void ((d.memberships[0] as { startDate: string }).startDate = "2026-13-01")), "invalid", /^memberships\[0\]\.startDate$/],
  ["an unknown session status", () => breakData((d) => void ((d.sessions[0] as { status: string }).status = "paused")), "invalid", /^sessions\[0\]\.status$/],
  ["a malformed QR token", () => breakData((d) => void ((d.qrCredentials[0] as { token: string }).token = "mh1_short")), "invalid", /^qrCredentials\[0\]\.token$/],
  ["an unknown counter", () => breakData((d) => void (d.counters.scans = 3)), "invalid", /^counters\.scans$/],
  ["a __proto__ key", () => JSON.stringify(exported()).replace('"counters":{', '"counters":{"__proto__":1,'), "invalid", /__proto__/],
  // Integrity.
  ["a duplicate member id", () => breakData((d) => void (d.members[1].id = d.members[0].id)), "invalid", /^members\[1\]\.id$/],
  ["a duplicate receipt number", () => breakData((d) => {
    const [a, b] = d.payments.filter((p) => p.receiptNumber !== null);
    (b as { receiptNumber: string }).receiptNumber = a.receiptNumber!;
  }), "invalid", /receiptNumber/],
  ["a payment for a member who doesn't exist", () => breakData((d) => void ((d.payments[0] as { memberId: string }).memberId = OTHER)), "invalid", /^payments\[0\]\.memberId$/],
  ["a record from another gym", () => breakData((d) => void ((d.plans[0] as { gymId: string }).gymId = OTHER)), "invalid", /^plans\[0\]\.gymId$/],
  ["a second active QR for one member", () => breakData((d) => void d.qrCredentials.push({ ...d.qrCredentials[0], id: OTHER as never, token: `mh1_${"B".repeat(43)}` as never })), "invalid", /isActive/],
  ["a missing phone on a member who isn't anonymised", () => breakData((d) => void (d.members[0].phone = null)), "invalid", /^members\[0\]\.phone$/],
  ["no active owner", () => breakData((d) => d.staff.forEach((s) => void (s.isActive = s.role !== "owner"))), "invalid", /no active owner/],
  ["a member counter below the members", () => breakData((d) => void (d.counters.member = 39)), "invalid", /counter/],
  // Business rules (checkDemoInvariants, F2c).
  ["a payment against another member's membership", () => breakData((d) => {
    const p = d.payments[0];
    (p as { memberId: string }).memberId = firstOf(d.members, (m) => m.id !== p.memberId).id;
  }), "invalid", /wrong member/],
  ["a gap in the receipt numbers", () => breakData((d) => {
    const p = d.payments.filter((x) => x.receiptNumber !== null).at(-1)!;
    (p as { receiptNumber: string }).receiptNumber = p.receiptNumber!.replace(/\d{5}$/, "99999");
  }), "invalid", /receipt/i],
  ["overlapping memberships", () => breakData((d) => void d.memberships.push({ ...d.memberships[0], id: OTHER as never })), "invalid", /overlapping memberships/],
  ["two open visits for one member", () => breakData((d) => {
    const member = d.sessions[0].memberId;
    d.sessions.filter((s) => s.memberId === member && s.status === "completed").slice(0, 2).forEach((s) => Object.assign(s, { status: "open", checkOutAt: null, checkOutSource: null, checkedOutBy: null, durationSeconds: null }));
  }), "invalid", /more than one open session/],
  ["a daily credit for the wrong visit", () => breakData((d) => {
    const c = d.dailyCredits[0];
    c.firstSessionId = firstOf(d.sessions, (s) => s.memberId === c.memberId && s.gymDate !== c.gymDate).id;
  }), "invalid", /credit/],
];

describe("validateDemoImport", () => {
  it("accepts a valid export unchanged", () => {
    const text = store().store.exportJson();
    const result = validateDemoImport(text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.envelope).toEqual(JSON.parse(text));
  });

  it.each(cases)("refuses %s", (_name, file, reason, match) => {
    const result = validateDemoImport(file());
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe(reason);
    expect(result.total).toBeGreaterThan(0);
    expect(result.problems.some((p) => match.test(p.path) || match.test(p.message)), JSON.stringify(result.problems.slice(0, 5))).toBe(true);
  });

  it("names the rule when a business rule is broken", () => {
    const result = validateDemoImport(breakData((d) => void d.memberships.push({ ...d.memberships[0], id: OTHER as never })));
    expect(!result.ok && result.problems.find((p) => /overlapping/.test(p.message))?.rule).toBe("MS-4");
  });

  it("reports at most 200 problems, with the full count", () => {
    const result = validateDemoImport(breakData((d) => d.sessions.forEach((s) => void ((s as { status: string }).status = "paused"))));
    expect(!result.ok && [result.problems.length, result.total]).toEqual([200, 464]);
  });
});

describe("importing into the store", () => {
  it.each(cases)("leaves saved data, the revision and other tabs untouched for %s", (_name, file) => {
    const { storage, channel, store: s } = store();
    s.write((d) => void (d.leads[0].status = "contacted"));
    const saved = storage.get(demoKey("data"));
    const before = s.getSnapshot();
    vi.mocked(channel.post).mockClear();
    expect(s.importJson(file()).ok).toBe(false);
    expect(storage.get(demoKey("data"))).toBe(saved);
    expect(s.getSnapshot()).toBe(before);
    expect(channel.post).not.toHaveBeenCalled();
  });

  it("moves the revision forward past what any tab saved", () => {
    const a = store();
    const file = a.store.exportJson();
    for (let i = 0; i < 5; i++) a.store.write((d) => void (d.leads[0].message = `edit ${i}`));
    // A second tab on the same storage that hasn't seen those writes yet.
    const b = createDemoStore({ storage: a.storage, seed: () => generateDemoData(today), now: () => "2026-12-04T05:00:00.000Z" });
    const stale = b.getSnapshot().revision;
    a.store.write((d) => void (d.leads[0].message = "newest"));
    expect(b.importJson(file)).toMatchObject({ ok: true });
    expect(b.getSnapshot().revision).toBeGreaterThan(stale + 1);
    expect(b.getSnapshot().revision).toBe(7);
  });

  it("says when an accepted import is kept for this tab only", () => {
    let full = false;
    const backend = new Map<string, string>();
    const local = {
      getItem: (k: string) => backend.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new DOMException("full", "QuotaExceededError");
        backend.set(k, v);
      },
      removeItem: (k: string) => void backend.delete(k),
    };
    return import("@/services/mock/store/storage").then(({ resilientStorage }) => {
      const storage = resilientStorage(local);
      const s = createDemoStore({ storage, seed: () => generateDemoData(today), now: () => "2026-12-04T05:00:00.000Z" });
      s.getSnapshot();
      const file = s.exportJson();
      const saved = backend.get(demoKey("data"));
      full = true;
      expect(s.importJson(file)).toEqual({ ok: true, persistent: false });
      // The browser's copy is the old one, whole: nothing half-written.
      expect(backend.get(demoKey("data"))).toBe(saved);
    });
  });

  it("keeps the unreadable saved text for download when it reseeds on load (E4)", () => {
    const storage = memoryStorage();
    const file = exported();
    (file.data.payments[0] as { amount: number }).amount = 1.5;
    const text = JSON.stringify(file);
    storage.set(demoKey("data"), text);
    const s = createDemoStore({ storage, seed: () => generateDemoData(today), now: () => "2026-12-04T05:00:00.000Z" });
    expect(s.getSnapshot().notice).toBe("reset-unreadable");
    expect(s.unreadableData()).toBe(text);
    expect(storage.get(demoKey("data"))).not.toBe(text);
  });
});

describe("data the demo services write can always be exported and imported", () => {
  it("round-trips after a sale, a payment, a visit and a lead", async () => {
    const d = demo();
    await d.signIn("owner");
    const m = await d.services.members.create(gymId, { fullName: "Round Trip", phone: "9000066001", email: null, emergencyContact: {}, idempotencyKey: key() } as never);
    await d.services.memberships.sell(gymId, { memberId: m.id, planId: d.store.getSnapshot().data.plans[1].id, startDate: today, initialPayment: { amount: 50_000, method: "cash", paidOn: today }, idempotencyKey: key() } as never);
    await d.services.attendance.checkIn(gymId, { memberId: m.id, requestId: key() } as never);
    await d.services.leads.submit({ gymSlug: d.store.getSnapshot().data.gym.slug, type: "enquiry", fullName: "Visitor", phone: "9000066002", consent: true } as never);
    const result = validateDemoImport(d.store.exportJson());
    expect(result.ok ? [] : result.problems).toEqual([]);
  });
});
