import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createClock, gymDateOf, gymInstant } from "@/services/mock/clock";
import { createDemoStore, type TabChannel } from "@/services/mock/store/demo-store";
import { SCHEMA_VERSION, SEED_VERSION } from "@/services/mock/store/envelope";
import { browserStorage, demoKey, memoryStorage, resilientStorage, type KeyValueStorage } from "@/services/mock/store/storage";
import { useDemoState } from "@/services/mock/store/use-demo-store";
import { generateDemoData } from "@/services/mock/seed/generate";
import type { IsoDate } from "@/types/primitives";

const today = "2026-12-04" as IsoDate;
const KEY = demoKey("data");

function setup(storage: KeyValueStorage = memoryStorage()) {
  const channel: TabChannel = { post: vi.fn(), close: vi.fn() };
  const seed = vi.fn(() => generateDemoData(today));
  const store = createDemoStore({ storage, seed, channel, now: () => "2026-12-04T05:00:00.000Z" });
  return { storage, channel, seed, store };
}

describe("demo store: loading", () => {
  it("doesn't touch storage until first read", () => {
    const storage = memoryStorage();
    const get = vi.spyOn(storage, "get");
    setup(storage);
    expect(get).not.toHaveBeenCalled();
  });

  it("seeds on first visit and says so", () => {
    const { store, storage } = setup();
    const snap = store.getSnapshot();
    expect(snap).toMatchObject({ status: "ready", revision: 0, notice: "seeded" });
    expect(snap.data.members).toHaveLength(40);
    expect(JSON.parse(storage.get(KEY)!)).toMatchObject({ kind: "mussel-hub-demo", schemaVersion: SCHEMA_VERSION, seedVersion: SEED_VERSION });
  });

  it("reuses saved data on the next visit", () => {
    const { storage, store } = setup();
    store.write((d) => void (d.members[0].fullName = "Changed in demo"));
    const next = setup(storage);
    expect(next.store.getSnapshot()).toMatchObject({ revision: 1, notice: null });
    expect(next.store.getSnapshot().data.members[0].fullName).toBe("Changed in demo");
    expect(next.seed).not.toHaveBeenCalled();
  });

  it("rebuilds from the seed when the saved version is old", () => {
    const storage = memoryStorage();
    setup(storage).store.getSnapshot();
    const saved = JSON.parse(storage.get(KEY)!);
    storage.set(KEY, JSON.stringify({ ...saved, schemaVersion: 0 }));
    expect(setup(storage).store.getSnapshot().notice).toBe("reset-new-version");
  });

  it("rebuilds saved F2b (seed version 1) data with the new-version notice (C-52)", () => {
    expect(SEED_VERSION).toBe(2);
    const storage = memoryStorage();
    setup(storage).store.getSnapshot();
    const saved = JSON.parse(storage.get(KEY)!);
    storage.set(KEY, JSON.stringify({ ...saved, seedVersion: 1, data: { ...saved.data, memberships: [] } }));
    const snap = setup(storage).store.getSnapshot();
    expect(snap.notice).toBe("reset-new-version");
    expect(snap.data.memberships.length).toBeGreaterThan(0);
  });

  it.each([["{not json"], [JSON.stringify({ kind: "something-else" })], [JSON.stringify({ kind: "mussel-hub-demo", schemaVersion: 1, seedVersion: SEED_VERSION, createdAt: "x", revision: 0, data: { members: "oops" } })]])(
    "rebuilds instead of crashing on unreadable data %#",
    (text) => {
      const storage = memoryStorage({ [KEY]: text });
      const snap = setup(storage).store.getSnapshot();
      expect(snap.notice).toBe("reset-unreadable");
      expect(snap.data.members).toHaveLength(40);
    },
  );

  it.each([
    ["another version", (saved: Record<string, unknown>) => JSON.stringify({ ...saved, seedVersion: 1, revision: 7 }), "reset-new-version"],
    ["broken records", (saved: Record<string, unknown>) => JSON.stringify({ ...saved, revision: 7, data: { members: "oops" } }), "reset-unreadable"],
  ] as const)("reseeding over %s goes past the saved revision, never back to 0 (C-57)", (_, saved, notice) => {
    const storage = memoryStorage();
    setup(storage).store.getSnapshot();
    storage.set(KEY, saved(JSON.parse(storage.get(KEY)!)));
    const snap = setup(storage).store.getSnapshot();
    expect(snap.notice).toBe(notice);
    expect(snap.revision).toBe(8);
    expect(JSON.parse(storage.get(KEY)!).revision).toBe(8);
  });

  it("starts at revision 0 when nothing usable or numbered was saved", () => {
    expect(setup(memoryStorage({ [KEY]: "{not json" })).store.getSnapshot().revision).toBe(0);
    expect(setup(memoryStorage({ [KEY]: JSON.stringify({ revision: -3 }) })).store.getSnapshot().revision).toBe(0);
  });

  it("returns the same snapshot object until something changes", () => {
    const { store } = setup();
    const a = store.getSnapshot();
    expect(store.getSnapshot()).toBe(a);
    store.write(() => undefined);
    expect(store.getSnapshot()).not.toBe(a);
  });
});

describe("demo store: writes and tabs", () => {
  it("saves, bumps the revision, notifies here and tells other tabs", () => {
    const { store, storage, channel } = setup();
    store.getSnapshot();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const result = store.write((d) => d.leads.length);
    expect(result).toBe(6);
    expect(store.getSnapshot().revision).toBe(1);
    expect(JSON.parse(storage.get(KEY)!).revision).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(channel.post).toHaveBeenCalledWith(1);
    unsubscribe();
    store.write(() => undefined);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("never mutates the snapshot a screen is holding", () => {
    const { store } = setup();
    const before = store.getSnapshot();
    store.write((d) => void (d.members[0].fullName = "Edited"));
    expect(before.data.members[0].fullName).not.toBe("Edited");
  });

  it("builds on another tab's write instead of overwriting it", () => {
    const shared = memoryStorage();
    const tabA = setup(shared).store;
    const tabB = setup(shared).store;
    tabA.getSnapshot();
    tabB.getSnapshot();
    tabA.write((d) => void (d.members[0].fullName = "From tab A"));
    tabB.write((d) => void (d.members[1].fullName = "From tab B"));
    const saved = JSON.parse(shared.get(KEY)!);
    expect(saved.data.members[0].fullName).toBe("From tab A");
    expect(saved.data.members[1].fullName).toBe("From tab B");
    expect(saved.revision).toBe(2);
  });

  it("picks up another tab's change when notified", () => {
    const shared = memoryStorage();
    const tabA = setup(shared).store;
    const tabB = setup(shared).store;
    tabB.getSnapshot();
    const listener = vi.fn();
    tabB.subscribe(listener);
    tabA.write((d) => void (d.leads[0].status = "contacted"));
    tabB.reloadIfNewer();
    expect(tabB.getSnapshot().data.leads[0].status).toBe("contacted");
    expect(listener).toHaveBeenCalledTimes(1);
    tabB.reloadIfNewer();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("resets to a fresh seed for every tab", () => {
    const { store, channel } = setup();
    store.write((d) => void (d.leads = []));
    store.reset();
    const snap = store.getSnapshot();
    expect(snap.notice).toBe("reset-by-user");
    expect(snap.data.leads).toHaveLength(6);
    expect(snap.revision).toBe(2);
    expect(channel.post).toHaveBeenLastCalledWith(2);
  });

  it("exports and imports a scenario, rejecting other versions and junk", () => {
    const a = setup().store;
    a.write((d) => void (d.members[0].fullName = "Scenario"));
    const json = a.exportJson();
    const b = setup().store;
    b.getSnapshot();
    // memoryStorage never persists, so an accepted import is "this tab only" here.
    expect(b.importJson(json)).toEqual({ ok: true, persistent: false });
    expect(b.getSnapshot()).toMatchObject({ notice: "imported" });
    expect(b.getSnapshot().data.members[0].fullName).toBe("Scenario");
    expect(b.importJson(JSON.stringify({ ...JSON.parse(json), seedVersion: 99 }))).toMatchObject({ ok: false, reason: "version" });
    expect(b.importJson("hello")).toMatchObject({ ok: false, reason: "not-json" });
  });
});

describe("storage fallback", () => {
  const throwing = () => ({
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  });

  it("falls back to memory when storage is blocked", () => {
    const s = resilientStorage(throwing());
    expect(s.persistent).toBe(false);
    s.set("k", "v");
    expect(s.get("k")).toBe("v");
  });

  it("keeps working in memory when a write hits the quota, and says so", () => {
    const backing = new Map<string, string>();
    let full = false;
    const s = resilientStorage({
      getItem: (k) => backing.get(k) ?? null,
      setItem: (k, v) => {
        if (full) throw new Error("QuotaExceededError");
        backing.set(k, v);
      },
      removeItem: (k) => void backing.delete(k),
    });
    s.set("a", "1");
    full = true;
    s.set("b", "2");
    expect(s.persistent).toBe(false);
    expect([s.get("a"), s.get("b")]).toEqual(["1", "2"]);
    const store = setup(s).store;
    expect(store.getSnapshot().persistent).toBe(false);
  });

  it("refuses to run on the server", () => {
    expect(() => browserStorage()).toThrow(/browser only/);
  });
});

describe("demo clock (gym-local, Asia/Kolkata)", () => {
  it("turns instants into gym dates across the IST midnight", () => {
    expect(gymDateOf("2026-12-03T18:29:59Z")).toBe("2026-12-03");
    expect(gymDateOf("2026-12-03T18:30:00Z")).toBe("2026-12-04");
    expect(gymInstant(today, "06:00")).toBe("2026-12-04T00:30:00.000Z");
  });
  it("can be pinned to a fixed instant", () => {
    const clock = createClock({ fixedNow: "2027-03-01T20:00:00+05:30" as never }, () => 0);
    expect(clock.today()).toBe("2027-03-01");
    expect(createClock({ fixedNow: null }, () => Date.parse("2026-12-04T19:00:00Z")).today()).toBe("2026-12-05");
  });
});

describe("hydration safety (FRONTEND-DATA-STRATEGY §5)", () => {
  it("renders the loading state on the server even when data is ready", () => {
    const { store } = setup();
    store.getSnapshot();
    function Probe() {
      const state = useDemoState(() => store);
      return createElement("p", null, state.status === "ready" ? `${state.data.members.length} members` : "loading");
    }
    expect(renderToString(createElement(Probe))).toBe("<p>loading</p>");
  });
});
