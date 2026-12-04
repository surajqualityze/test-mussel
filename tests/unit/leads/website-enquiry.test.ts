// submitWebsiteEnquiry() (C-57 E7): the website's one door into the browser demo. It loads the
// demo leads service on submit, keeps the service's rules (validation, consent LD-2, honeypot,
// repeat enquiries LD-1) and always answers with an ActionResult and the demo-only notice.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GYM_SLUG } from "@/services/fixtures/gym";
import type { DemoData } from "@/services/mock/store/records";

type Data = typeof import("@/features/leads/data");

/** A minimal browser for one test: its own localStorage, an address bar, no other tabs. */
function stubBrowser(search: string) {
  const items = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, String(v)),
    removeItem: (k: string) => void items.delete(k),
  };
  vi.stubGlobal("window", { localStorage, location: { search }, addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("BroadcastChannel", undefined);
  return items;
}

async function load(search = "?mockLatency=none"): Promise<{ data: Data; saved: () => DemoData; items: Map<string, string> }> {
  const items = stubBrowser(search);
  const data = await import("@/features/leads/data");
  const saved = () => {
    const raw = items.get("mussel-hub:demo:v1:data");
    if (!raw) throw new Error("nothing saved");
    return (JSON.parse(raw) as { data: DemoData }).data;
  };
  return { data, saved, items };
}

const enquiry = (over: Record<string, unknown> = {}) => ({
  gymSlug: GYM_SLUG,
  type: "enquiry" as const,
  fullName: "Website Visitor",
  phone: "9000077001",
  consent: true as const,
  message: "Timings?",
  ...over,
});

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("@/services/mock/website");
});

describe("submitWebsiteEnquiry", () => {
  it("saves the enquiry as demo data and answers with the demo-only notice (C-34)", async () => {
    const { data, saved } = await load();
    const result = await data.submitWebsiteEnquiry(enquiry());
    expect(result).toEqual({ ok: true, data: { notice: data.DEMO_ENQUIRY_NOTICE } });
    expect(data.DEMO_ENQUIRY_NOTICE).toBe("Demo only: this enquiry was saved in your browser and was not sent to the gym.");
    expect(saved().leads.at(-1)).toMatchObject({ source: "website", status: "new", phone: "+919000077001", message: "Timings?" });
  });

  it("refuses an enquiry without consent, with a field error, and stores nothing (LD-2)", async () => {
    const { data, items } = await load();
    const result = await data.submitWebsiteEnquiry(enquiry({ consent: false }) as never);
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", origin: "mock" });
    expect(!result.ok && result.fieldErrors?.consent).toBe("Please agree to be contacted so the gym can reply.");
    const before = items.get("mussel-hub:demo:v1:data");
    // Validation fails before any write: whatever was seeded is unchanged.
    expect(before === undefined || !(JSON.parse(before) as { data: DemoData }).data.leads.some((l) => l.phone === "+919000077001")).toBe(true);
  });

  it("returns field errors for an invalid phone and name", async () => {
    const { data } = await load();
    const result = await data.submitWebsiteEnquiry(enquiry({ phone: "12345", fullName: "A" }));
    expect(result.ok).toBe(false);
    expect(!result.ok && Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["fullName", "phone"]);
  });

  it("adds a repeat enquiry from the same phone to the open lead (LD-1)", async () => {
    const { data, saved } = await load();
    await data.submitWebsiteEnquiry(enquiry());
    const leads = saved().leads.length;
    const result = await data.submitWebsiteEnquiry(enquiry({ message: "Still interested" }));
    expect(result.ok).toBe(true);
    expect(saved().leads).toHaveLength(leads);
    expect(saved().leadActivities.at(-1)).toMatchObject({ kind: "note", actorUserId: null });
  });

  it("gives a filled honeypot the normal success and stores nothing", async () => {
    const { data, items } = await load();
    const result = await data.submitWebsiteEnquiry(enquiry({ website: "http://spam.example" }));
    expect(result).toEqual({ ok: true, data: { notice: data.DEMO_ENQUIRY_NOTICE } });
    const raw = items.get("mussel-hub:demo:v1:data");
    expect(raw === undefined || !(JSON.parse(raw) as { data: DemoData }).data.leads.some((l) => l.phone === "+919000077001")).toBe(true);
  });

  it("honours ?mockOffline=1, so the form's error state can be tried (E6)", async () => {
    const { data } = await load("?mockOffline=1&mockLatency=none");
    expect(await data.submitWebsiteEnquiry(enquiry())).toMatchObject({ ok: false, code: "UNAVAILABLE", origin: "mock" });
  });

  it("answers UNAVAILABLE, never throws, when the demo code can't be loaded (offline chunk)", async () => {
    vi.doMock("@/services/mock/website", () => {
      throw new Error("Failed to fetch dynamically imported module");
    });
    const { data } = await load();
    expect(await data.submitWebsiteEnquiry(enquiry())).toMatchObject({ ok: false, code: "UNAVAILABLE", origin: "mock" });
  });

  it("loads the demo leads service only when submitting", async () => {
    stubBrowser("?mockLatency=none");
    const website = vi.fn();
    vi.doMock("@/services/mock/website", async (original) => {
      website();
      return original();
    });
    const data = await import("@/features/leads/data");
    expect(website).not.toHaveBeenCalled();
    await data.submitWebsiteEnquiry(enquiry());
    expect(website).toHaveBeenCalledTimes(1);
  });
});
