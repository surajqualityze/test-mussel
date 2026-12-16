// F2e.2 dev-tools commands (C-57): reset and import scope, revisions that never go backwards,
// the shared demo clock, simulated failures and latency, auto-checkout, "Inside now",
// diagnostics and the build marker. Two "tabs" are two stores and two service sets over one
// shared storage; cross-tab notifications are delivered by hand, as the browser would.

import { afterEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/errors";
import { demoPasswordFor } from "@/services/fixtures/demo-password";
import { personas, type PersonaKey } from "@/services/fixtures/people";
import { gymInstant } from "@/services/mock/clock";
import { createMockServices, MH_MOCK_RUNTIME } from "@/services/mock/index";
import { LATENCY_PRESETS } from "@/services/mock/runtime/context";
import { AFTER_CLOSING_MS } from "@/services/mock/runtime/devtools";
import { generateDemoData } from "@/services/mock/seed/generate";
import { CLOCK_KEY, createClockStore } from "@/services/mock/store/clock-store";
import { createDemoStore } from "@/services/mock/store/demo-store";
import { demoKey, memoryStorage, type KeyValueStorage } from "@/services/mock/store/storage";
import { validateDemoData } from "@/services/mock/store/validate-import";
import type { IsoDate } from "@/types/primitives";

/** Friday 4 Dec 2026, 10:30 IST: the gym is open (06:00–22:00 Mon–Sat, closed Sunday). */
const REAL_NOW = Date.parse("2026-12-04T05:00:00.000Z");

const tabs: { store: { getSnapshot(): { data: unknown } } }[] = [];
afterEach(() => {
  // Whatever the dev tools left behind must still pass the full import checks.
  for (const t of tabs.splice(0)) {
    const check = validateDemoData(t.store.getSnapshot().data);
    expect(check.ok ? [] : check.problems.slice(0, 5)).toEqual([]);
  }
});

function tab(storage: KeyValueStorage = memoryStorage()) {
  const clockStore = createClockStore(storage, () => REAL_NOW);
  const store = createDemoStore({ storage, now: () => clockStore.clock().now(), seed: () => generateDemoData(clockStore.clock().today()) });
  const mock = createMockServices({ store, storage, clockStore, latency: LATENCY_PRESETS.none });
  const t = {
    ...mock,
    storage,
    store,
    gymId: () => store.getSnapshot().data.gym.id,
    async signIn(key: PersonaKey) {
      await mock.services.auth.signIn({ email: personas.find((p) => p.key === key)!.email, password: demoPasswordFor(personas.find((p) => p.key === key)!.email) });
    },
  };
  tabs.push(t);
  return t;
}

const owner = personas.find((p) => p.key === "owner")!;

describe("reset (E2)", () => {
  it("reseeds the data, clears the outbox and signs out every tab, keeping the clock", async () => {
    const shared = memoryStorage();
    const a = tab(shared);
    const b = tab(shared);
    await a.signIn("owner");
    await a.services.auth.requestReset({ email: owner.email });
    a.devtools.setClock("2026-12-04T06:00:00.000Z");
    a.store.write((d) => void (d.leads = []));
    b.store.getSnapshot();
    expect(a.devtools.outbox()).toHaveLength(1);
    const before = a.store.getSnapshot().revision;

    a.devtools.resetDemo();

    const snap = a.store.getSnapshot();
    expect(snap).toMatchObject({ notice: "reset-by-user" });
    expect(snap.revision).toBeGreaterThan(before);
    expect(snap.data.leads.length).toBeGreaterThan(0);
    expect(a.devtools.outbox()).toEqual([]);
    expect(await a.services.auth.getSession()).toBeNull();
    expect(await b.services.auth.getSession()).toBeNull();
    expect(a.devtools.clockSetting()).toEqual({ fixedNow: "2026-12-04T06:00:00.000Z" });
    // The other tab picks up the new data and is told it was replaced elsewhere.
    b.store.reloadIfNewer();
    expect(b.store.getSnapshot()).toMatchObject({ revision: snap.revision, notice: "replaced-in-other-tab" });
  });

  it("forgets failed sign-ins too, so the rate limit starts again", async () => {
    const a = tab();
    await expect(a.services.auth.signIn({ email: owner.email, password: "wrong-password" })).rejects.toBeInstanceOf(ServiceError);
    expect(JSON.parse(a.storage.get(demoKey("session"))!).failures).not.toEqual({});
    a.devtools.resetDemo();
    expect(JSON.parse(a.storage.get(demoKey("session"))!)).toEqual({ session: null, failures: {} });
  });
});

describe("import (E3)", () => {
  it("an accepted file clears the outbox and signs out", async () => {
    const a = tab();
    const file = a.devtools.exportDemo();
    await a.signIn("owner");
    await a.services.auth.requestReset({ email: owner.email });
    expect(a.devtools.importDemo(file)).toEqual({ ok: true, persistent: false });
    expect(a.devtools.outbox()).toEqual([]);
    expect(await a.services.auth.getSession()).toBeNull();
    expect(a.store.getSnapshot().notice).toBe("imported");
  });

  it("a refused file changes nothing: data, revision, outbox and sign-in stay", async () => {
    const a = tab();
    await a.signIn("owner");
    await a.services.auth.requestReset({ email: owner.email });
    const saved = a.storage.get(demoKey("data"));
    const revision = a.store.getSnapshot().revision;
    expect(a.devtools.importDemo("{}")).toMatchObject({ ok: false, reason: "not-demo" });
    expect(a.storage.get(demoKey("data"))).toBe(saved);
    expect(a.store.getSnapshot().revision).toBe(revision);
    expect(a.devtools.outbox()).toHaveLength(1);
    expect(await a.services.auth.getSession()).not.toBeNull();
  });
});

describe("revisions never go backwards (C-57)", () => {
  it("reset and import in a tab that hasn't seen another tab's writes still move forward", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    const b = tab(shared);
    b.store.getSnapshot(); // b sees revision 0 and nothing after it
    for (let i = 0; i < 3; i++) a.store.write((d) => void (d.leads[0].message = `note ${i}`));
    expect(a.store.getSnapshot().revision).toBe(3);
    b.devtools.resetDemo();
    expect(b.store.getSnapshot().revision).toBe(4);
    a.devtools.importDemo(a.devtools.exportDemo());
    expect(a.store.getSnapshot().revision).toBe(5);
    b.store.write((d) => void (d.leads[0].message = "after import"));
    expect(b.store.getSnapshot().revision).toBe(6);
  });

  it("a tab whose in-memory revision is ahead of storage never reuses a number", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    a.store.write((d) => void (d.leads[0].message = "one"));
    a.store.write((d) => void (d.leads[0].message = "two"));
    // Something rolled storage back to an older copy (another tab's stale import, a manual edit).
    const older = JSON.parse(shared.get(demoKey("data"))!);
    shared.set(demoKey("data"), JSON.stringify({ ...older, revision: 0 }));
    a.store.write((d) => void (d.leads[0].message = "three"));
    expect(a.store.getSnapshot().revision).toBe(3);
  });
});

describe("saved data gone from under a tab (write no longer reseeds silently)", () => {
  it("refuses the write with UNAVAILABLE, reloads a fresh seed with a notice, and moves the revision on", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    a.store.write((d) => void (d.leads[0].message = "kept?"));
    const revision = a.store.getSnapshot().revision;
    shared.remove(demoKey("data")); // localStorage.clear() in another tab
    const change = vi.fn();
    let error: unknown;
    try {
      a.store.write(change);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ServiceError);
    expect((error as ServiceError).code).toBe("UNAVAILABLE");
    expect(change).not.toHaveBeenCalled();
    const snap = a.store.getSnapshot();
    expect(snap.notice).toBe("replaced-in-other-tab");
    expect(snap.revision).toBeGreaterThan(revision);
    expect(snap.data.leads[0].message).not.toBe("kept?");
    expect(a.store.unreadableData()).toBeNull(); // nothing unreadable: it was simply gone
  });

  it("keeps unreadable text for download when another tab wrote garbage", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    a.store.getSnapshot();
    shared.set(demoKey("data"), "{garbage");
    expect(() => a.store.write(() => {})).toThrow(ServiceError);
    expect(a.store.getSnapshot().notice).toBe("reset-unreadable");
    expect(a.devtools.unreadableData()).toBe("{garbage");
  });

  it("a tab notified of a cleared storage reseeds with a notice instead of showing stale data", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    a.store.getSnapshot();
    const listener = vi.fn();
    a.store.subscribe(listener);
    shared.remove(demoKey("data"));
    a.store.reloadIfNewer();
    expect(listener).toHaveBeenCalled();
    expect(a.store.getSnapshot().notice).toBe("replaced-in-other-tab");
    expect(shared.get(demoKey("data"))).not.toBeNull();
  });

  it("a write before the first read still loads (or seeds) first", () => {
    const a = tab();
    expect(a.store.write((d) => d.leads.length)).toBeGreaterThan(0);
    expect(a.store.getSnapshot().revision).toBe(1);
  });
});

describe("demo clock (shared by every tab)", () => {
  it("pins, steps and returns to real time; other tabs follow when told", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    const b = tab(shared);
    const heard = vi.fn();
    b.clockStore.subscribe(heard);

    a.devtools.setClock("2026-12-04T06:00:00+05:30");
    expect(a.devtools.clockSetting()).toEqual({ fixedNow: "2026-12-04T00:30:00.000Z" });
    b.clockStore.reload(); // the `storage` event on the clock key
    expect(heard).toHaveBeenCalledTimes(1);
    expect(b.devtools.diagnostics().now).toBe("2026-12-04T00:30:00.000Z");
    b.clockStore.reload();
    expect(heard).toHaveBeenCalledTimes(1); // nothing changed, nothing heard

    a.devtools.stepClock(24 * 60 * 60 * 1000);
    expect(a.devtools.diagnostics().today).toBe("2026-12-05");
    a.devtools.stepClock(-60 * 60 * 1000);
    expect(a.devtools.diagnostics().now).toBe("2026-12-04T23:30:00.000Z");

    a.devtools.setClock(null);
    expect(shared.get(CLOCK_KEY)).toBeNull();
    expect(a.devtools.diagnostics().now).toBe(new Date(REAL_NOW).toISOString());
  });

  it("refuses a time that isn't one", () => {
    const a = tab();
    expect(() => a.devtools.setClock("tomorrow-ish")).toThrow();
    expect(a.devtools.clockSetting()).toEqual({ fixedNow: null });
  });

  it("'after closing' is five minutes past today's closing time, and unavailable on a closed day", () => {
    const a = tab();
    expect(a.devtools.clockAfterClosing()).toEqual({ fixedNow: new Date(Date.parse(gymInstant("2026-12-04" as IsoDate, "22:00")) + AFTER_CLOSING_MS).toISOString() });
    a.devtools.setClock(gymInstant("2026-12-06" as IsoDate, "10:00")); // Sunday
    expect(a.devtools.clockAfterClosing()).toBeNull();
    expect(a.devtools.clockSetting().fixedNow).toBe(gymInstant("2026-12-06" as IsoDate, "10:00"));
  });

  it("reset and import keep the clock (E2, E3)", () => {
    const a = tab();
    a.devtools.setClock("2026-12-04T06:00:00.000Z");
    a.devtools.resetDemo();
    a.devtools.importDemo(a.devtools.exportDemo());
    expect(a.devtools.clockSetting()).toEqual({ fixedNow: "2026-12-04T06:00:00.000Z" });
  });
});

describe("Inside now helper and auto-checkout (E9)", () => {
  it("checks in the next admissible member, lists them, checks them out", async () => {
    const a = tab();
    await a.signIn("receptionist");
    const insideBefore = await a.devtools.insideNow();
    const outcome = await a.devtools.checkInNextMember();
    expect(outcome?.result).toBe("checked_in");
    const inside = await a.devtools.insideNow();
    expect(inside).toHaveLength(insideBefore.length + 1);
    const mine = inside.find((i) => i.member.id === outcome!.member!.id)!;
    await a.devtools.checkOut(mine.session.id);
    expect(await a.devtools.insideNow()).toHaveLength(insideBefore.length);
  });

  it("never picks someone already inside, so repeated clicks admit different members", async () => {
    const a = tab();
    await a.signIn("owner");
    const first = await a.devtools.checkInNextMember();
    const second = await a.devtools.checkInNextMember();
    expect(first?.result).toBe("checked_in");
    expect(second?.result).toBe("checked_in");
    expect(second!.member!.id).not.toBe(first!.member!.id);
  });

  it("goes through the real service: signed out or a member gets the service's error", async () => {
    const a = tab();
    await expect(a.devtools.checkInNextMember()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await a.signIn("memberA");
    await expect(a.devtools.checkInNextMember()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("'after closing' then 'run auto-checkout now' closes open visits, once", async () => {
    const a = tab();
    await a.signIn("owner");
    await a.devtools.checkInNextMember();
    expect(a.devtools.runAutoCheckout()).toBe(0); // nothing due yet
    a.devtools.clockAfterClosing();
    const closed = a.devtools.runAutoCheckout();
    expect(closed).toBeGreaterThanOrEqual(1);
    expect(a.store.getSnapshot().data.sessions.filter((s) => s.status === "open")).toEqual([]);
    const revision = a.store.getSnapshot().revision;
    expect(a.devtools.runAutoCheckout()).toBe(0);
    expect(a.store.getSnapshot().revision).toBe(revision); // nothing written the second time
  });
});

describe("simulated failures and latency (E6, this tab only)", () => {
  it("sets latency by preset and tells listeners; other tabs keep theirs", () => {
    const shared = memoryStorage();
    const a = tab(shared);
    const b = tab(shared);
    const heard = vi.fn();
    a.devtools.onSettingsChange(heard);
    a.devtools.setLatency("slow");
    a.devtools.setFaults({ offline: true });
    expect(heard).toHaveBeenCalledTimes(2);
    expect(a.devtools.latency()).toEqual({ minMs: 2000, maxMs: 3000 });
    expect(a.devtools.faults()).toEqual({ error: null, offline: true });
    expect(b.devtools.latency()).toEqual(LATENCY_PRESETS.none);
    expect(b.devtools.faults()).toEqual({ error: null, offline: false });
  });

  it("refuses latency that makes no sense", () => {
    const a = tab();
    expect(() => a.devtools.setLatency("warp" as never)).toThrow();
  });
});

describe("diagnostics and checks", () => {
  it("reports versions, revision, storage use and the clock", () => {
    const a = tab();
    a.store.write((d) => void (d.leads[0].message = "x"));
    const diag = a.devtools.diagnostics();
    expect(diag).toMatchObject({ schemaVersion: 2, seedVersion: 3, revision: 1, persistent: false, notice: null, quotaChars: 5 * 1024 * 1024, clock: { fixedNow: null } });
    expect(diag.storedChars.data).toBeGreaterThan(100_000);
    expect(diag.storedChars.clock).toBe(0);
  });

  it("'Check data now' runs the full import checks on this tab's data", () => {
    const a = tab();
    expect(a.devtools.checkData()).toMatchObject({ ok: true });
  });
});

describe("build marker (C-37)", () => {
  it("is a property of the services object, so minification keeps it", () => {
    expect(tab().marker).toBe(MH_MOCK_RUNTIME);
    expect(MH_MOCK_RUNTIME).toBe("MH_MOCK_RUNTIME");
  });
});

describe("outbox rows (E11): link and status judged like the auth service", () => {
  it("reset links: valid, replaced by a newer request, used, expired after 1 hour", async () => {
    const a = tab();
    await a.services.auth.requestReset({ email: owner.email });
    let rows = a.devtools.outboxRows();
    expect(rows).toEqual([expect.objectContaining({ status: "valid", link: expect.stringMatching(/^\/auth\/reset\?token=[A-Za-z0-9_-]{24}$/) })]);
    await a.services.auth.requestReset({ email: owner.email });
    rows = a.devtools.outboxRows();
    expect(rows.map((r) => r.status)).toEqual(["valid", "replaced"]); // newest first
    const token = rows[0].entry.payload.token as string;
    await a.services.auth.resetPassword({ token, password: "a-new-demo-password-1", confirmPassword: "a-new-demo-password-1" } as never);
    expect(a.devtools.outboxRows()[0].status).toBe("used");
    await a.services.auth.requestReset({ email: owner.email });
    a.devtools.stepClock(60 * 60 * 1000); // exactly 1 hour later the link has expired
    expect(a.devtools.outboxRows()[0].status).toBe("expired");
  });

  it("invite links: valid, replaced by a resend, used once accepted", async () => {
    const a = tab();
    await a.signIn("receptionist");
    const m = await a.services.members.create(a.gymId(), { fullName: "Invite Person", phone: "+919000099201", email: "invite.person@example.com", emergencyContact: {}, idempotencyKey: crypto.randomUUID() } as never);
    await a.services.members.invite(a.gymId(), { memberId: m.id });
    expect(a.devtools.outboxRows()).toEqual([expect.objectContaining({ status: "valid", link: expect.stringMatching(/^\/auth\/accept-invite\?token=/) })]);
    await a.services.members.invite(a.gymId(), { memberId: m.id });
    expect(a.devtools.outboxRows().map((r) => r.status)).toEqual(["valid", "replaced"]);
    const token = a.devtools.outboxRows()[0].entry.payload.token as string;
    await a.services.auth.signOut();
    await a.services.auth.acceptInvite({ token, password: "a-new-demo-password-1", confirmPassword: "a-new-demo-password-1" } as never);
    expect(a.devtools.outboxRows().map((r) => r.status)).toEqual(["used", "replaced"]);
  });

  it("invite links expire after 7 days", async () => {
    const a = tab();
    await a.signIn("owner");
    const m = await a.services.members.create(a.gymId(), { fullName: "Late Person", phone: "+919000099202", email: "late.person@example.com", emergencyContact: {}, idempotencyKey: crypto.randomUUID() } as never);
    await a.services.members.invite(a.gymId(), { memberId: m.id });
    a.devtools.stepClock(8 * 24 * 60 * 60 * 1000);
    expect(a.devtools.outboxRows()[0].status).toBe("expired");
  });
});
