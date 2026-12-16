// Writes from two tabs at the same moment (C-57 E8). `localStorage` has no locking across tabs,
// so when tab A reads, tab B saves, and only then tab A saves, B's update is lost. That is
// accepted and documented for Phase 1A; no concurrency safety is claimed. What must never
// happen is corruption: whatever ends up saved must be one whole copy that passes every import
// check, including the F2c business rules, and the revision must not go backwards.
//
// The race is forced, not hoped for: tab A's save of the data key is held back until tab B has
// finished its own command, which is exactly the interleaving two real tabs can produce.
// Real-browser versions of these tests come with the F2e.5 Playwright suite.

import { describe, expect, it } from "vitest";
import { demoPasswordFor } from "@/services/fixtures/demo-password";
import { personas } from "@/services/fixtures/people";
import { createMockServices } from "@/services/mock/index";
import { LATENCY_PRESETS } from "@/services/mock/runtime/context";
import { generateDemoData } from "@/services/mock/seed/generate";
import { createClockStore } from "@/services/mock/store/clock-store";
import { createDemoStore } from "@/services/mock/store/demo-store";
import { readEnvelope } from "@/services/mock/store/envelope";
import { demoKey, memoryStorage, type KeyValueStorage } from "@/services/mock/store/storage";
import { validateDemoData } from "@/services/mock/store/validate-import";
import type { IdempotencyKey, IsoDate, MembershipId, Paise } from "@/types/primitives";

const DATA = demoKey("data");
const REAL_NOW = Date.parse("2026-12-04T05:00:00.000Z"); // Friday 10:30 IST, gym open

/** Storage whose saves of the data key can be held back, to force the race. */
function racing(shared: KeyValueStorage) {
  let holding = false;
  const pending: [string, string][] = [];
  const storage: KeyValueStorage = {
    get: (k) => shared.get(k),
    set: (k, v) => (holding && k === DATA ? void pending.push([k, v]) : shared.set(k, v)),
    remove: (k) => shared.remove(k),
    get persistent() {
      return shared.persistent;
    },
  };
  return {
    storage,
    hold: () => void (holding = true),
    release() {
      holding = false;
      for (const [k, v] of pending.splice(0)) shared.set(k, v);
    },
  };
}

function tab(storage: KeyValueStorage) {
  const clockStore = createClockStore(storage, () => REAL_NOW);
  const store = createDemoStore({ storage, now: () => clockStore.clock().now(), seed: () => generateDemoData(clockStore.clock().today()) });
  return { store, ...createMockServices({ store, storage, clockStore, latency: LATENCY_PRESETS.none }) };
}

const key = () => crypto.randomUUID() as IdempotencyKey;

/** Two tabs over one storage, both signed in as the owner; A's data saves can be held. */
async function twoTabs() {
  const shared = memoryStorage();
  const race = racing(shared);
  const a = tab(race.storage);
  const b = tab(shared);
  const owner = personas.find((p) => p.key === "owner")!;
  await b.services.auth.signIn({ email: owner.email, password: demoPasswordFor(owner.email) }); // the session key is shared
  a.store.getSnapshot();
  b.store.getSnapshot();
  return { shared, race, a, b };
}

/** What's saved must be one whole copy that passes every check. */
function expectSavedIsValid(shared: KeyValueStorage) {
  const saved = readEnvelope(shared.get(DATA), "records");
  expect(saved.ok).toBe(true);
  if (!saved.ok) return;
  const check = validateDemoData(saved.envelope.data);
  expect(check.ok ? [] : check.problems.slice(0, 5)).toEqual([]);
  return saved.envelope;
}

type Tab = Awaited<ReturnType<typeof twoTabs>>["a"];

/** A interleaved with B: A computes from the old copy, B saves, then A's save lands. */
async function race(command: (t: Tab, who: "a" | "b") => Promise<unknown>) {
  const ctx = await twoTabs();
  const before = ctx.a.store.getSnapshot().revision;
  ctx.race.hold();
  const resultA = await command(ctx.a, "a").then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));
  const resultB = await command(ctx.b, "b").then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));
  ctx.race.release();
  const saved = expectSavedIsValid(ctx.shared)!;
  expect(saved.revision).toBeGreaterThan(before);
  // A fresh tab loads what's saved without reseeding: the record checks pass on load too.
  expect(tab(ctx.shared).store.getSnapshot().notice).toBeNull();
  return { ...ctx, saved, resultA, resultB };
}

describe("simultaneous writes from two tabs (C-57 E8)", () => {
  it("two check-ins of the same next member: one may be lost, nothing is corrupted", async () => {
    const r = await race((t) => t.devtools.checkInNextMember());
    expect(r.resultA.ok && r.resultB.ok).toBe(true);
    const open = r.saved.data.sessions.filter((s) => s.status === "open");
    // Last save wins: A's copy, with one open session for that member, never two.
    expect(new Set(open.map((s) => s.memberId)).size).toBe(open.length);
  });

  it("two new members from two desks: one member code, no duplicate, counter consistent", async () => {
    const r = await race((t, who) =>
      t.services.members.create(t.store.getSnapshot().data.gym.id, {
        fullName: `Desk ${who.toUpperCase()} Person`,
        phone: who === "a" ? "+919000099101" : "+919000099102",
        email: `desk.${who}@example.com`,
        emergencyContact: {},
        idempotencyKey: key(),
      } as never),
    );
    expect(r.resultA.ok && r.resultB.ok).toBe(true);
    const created = r.saved.data.members.filter((m) => m.fullName.startsWith("Desk "));
    expect(created.map((m) => m.fullName)).toEqual(["Desk A Person"]); // B's member is the lost update
  });

  it("two payments on one membership: one receipt number kept, no gap, no duplicate, balance valid", async () => {
    const ctx = await twoTabs();
    const d = ctx.a.store.getSnapshot().data;
    // A membership with room for two small payments (checked by the service itself below).
    const target = await (async () => {
      for (const m of d.memberships.filter((x) => x.cancelledAt === null)) {
        const pay = await ctx.b.services.payments.memberPayments(d.gym.id, m.memberId);
        const balance = pay.balances.find((x) => x.membershipId === m.id);
        if (balance && balance.outstanding >= 2_000) return m.id as MembershipId;
      }
      return null;
    })();
    expect(target, "the seed has a membership with an outstanding balance").not.toBeNull();
    const before = ctx.a.store.getSnapshot().revision;
    const pay = (t: Tab) =>
      t.services.payments.record(d.gym.id, { membershipId: target!, amount: 1_000 as Paise, method: "cash", paidOn: "2026-12-04" as IsoDate, reference: null, notes: null, idempotencyKey: key() } as never);
    ctx.race.hold();
    const pa = await pay(ctx.a);
    const pb = await pay(ctx.b);
    ctx.race.release();
    // Both tabs were handed the same next receipt number; only one of them is saved.
    expect(pa.receiptNumber).toBe(pb.receiptNumber);
    const saved = expectSavedIsValid(ctx.shared)!;
    expect(saved.revision).toBeGreaterThan(before);
    expect(saved.data.payments.filter((p) => p.receiptNumber === pa.receiptNumber)).toHaveLength(1);
  });

  it("check-in in one tab while the other runs auto-checkout: still one whole, valid copy", async () => {
    const r = await race((t, who) => (who === "a" ? t.devtools.checkInNextMember() : Promise.resolve(t.devtools.runAutoCheckout())));
    expect(r.resultA.ok && r.resultB.ok).toBe(true);
  });

  it("an import in one tab racing a write in the other: either whole copy, never a mix", async () => {
    const ctx = await twoTabs();
    const file = JSON.parse(ctx.b.devtools.exportDemo());
    file.data.leads[0].message = "from the imported file";
    ctx.race.hold();
    ctx.a.store.write((dd) => void (dd.leads[1].message = "from tab A's write"));
    expect(ctx.b.devtools.importDemo(JSON.stringify(file))).toMatchObject({ ok: true });
    ctx.race.release();
    const saved = expectSavedIsValid(ctx.shared)!;
    const imported = saved.data.leads[0].message === "from the imported file";
    const written = saved.data.leads[1].message === "from tab A's write";
    expect(imported !== written).toBe(true); // exactly one of the two copies, never both mixed
  });

  it("without a race, a tab that hasn't reloaded still keeps the other tab's change", async () => {
    const { a, b, shared } = await twoTabs();
    a.store.write((dd) => void (dd.leads[0].message = "A"));
    b.store.write((dd) => void (dd.leads[1].message = "B")); // b never reloaded
    const saved = expectSavedIsValid(shared)!;
    expect([saved.data.leads[0].message, saved.data.leads[1].message]).toEqual(["A", "B"]);
  });
});
