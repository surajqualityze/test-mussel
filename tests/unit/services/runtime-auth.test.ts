import { describe, expect, it, vi } from "vitest";
import { demoKey } from "@/services/mock/store/storage";
import { firstVisit, DEMO_PASSWORD, demoPasswordFor } from "@/services/fixtures/demo-password";
import { canUsePortal } from "@/lib/auth/portals";
import { landingAfterSignIn } from "@/features/auth/access";
import { personas } from "@/services/fixtures/people";
import { createClock } from "@/services/mock/clock";
import { createMockServices } from "@/services/mock/index";
import { createDemoStore } from "@/services/mock/store/demo-store";
import { generateDemoData } from "@/services/mock/seed/generate";
import { memoryStorage } from "@/services/mock/store/storage";
import { roleMatrix } from "@/lib/permissions/matrix";
import type { GymId, IsoDate } from "@/types/primitives";
import { RESET_LINK_MS } from "@/services/mock/services/auth";
import { demo, gymId, linkedChannels, rejects, START, type Demo } from "./helpers";

const owner = personas[0];

describe("command pipeline (C-53)", () => {
  it("refuses signed-out calls with UNAUTHENTICATED", async () => {
    const d = demo();
    await rejects(d.services.members.search(gymId, { query: "Sara", limit: 10 }), "UNAUTHENTICATED");
  });

  it("refuses another gym's id with NOT_FOUND (no cross-tenant ids)", async () => {
    const d = demo();
    await d.signIn("owner");
    await rejects(d.services.gym.getGym("00000000-0000-4000-8000-000000000000" as GymId), "NOT_FOUND");
  });

  it("simulates a forced error and offline, then recovers", async () => {
    const d = demo();
    await d.signIn("owner");
    d.devtools.setFaults({ error: "FORBIDDEN" });
    await rejects(d.services.gym.getGym(gymId), "FORBIDDEN");
    d.devtools.setFaults({ error: null, offline: true });
    await rejects(d.services.gym.getGym(gymId), "UNAVAILABLE");
    d.devtools.setFaults({ offline: false });
    await expect(d.services.gym.getGym(gymId)).resolves.toMatchObject({ id: gymId });
  });

  it("waits 150–400 ms by default (FRONTEND-DATA-STRATEGY §6)", async () => {
    vi.useFakeTimers();
    try {
      const storage = memoryStorage();
      const store = createDemoStore({ storage, now: () => START, seed: () => generateDemoData("2026-12-04" as IsoDate) });
      const { services } = createMockServices({ store, storage, clock: () => createClock({ fixedNow: START }), random: () => 0 });
      let done = false;
      void services.auth.signIn({ email: owner.email, password: demoPasswordFor(owner.email) }).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(149);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves storage untouched when a rule fails mid-write", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const before = d.storage.get(demoKey("data"));
    const meera = d.store.getSnapshot().data.members[0];
    // A receptionist may not backdate a start by more than 7 days (MS-12).
    await rejects(
      d.services.memberships.sell(gymId, { memberId: meera.id, planId: d.store.getSnapshot().data.plans[0].id, startDate: "2026-11-01" as IsoDate, idempotencyKey: crypto.randomUUID() as never } as never),
      "START_DATE_BACKDATED",
    );
    expect(d.storage.get(demoKey("data"))).toBe(before);
  });

  it("returns copies, so changing a result doesn't change demo data", async () => {
    const d = demo();
    await d.signIn("owner");
    const g = await d.services.gym.getGym(gymId);
    g.name = "Changed by a screen";
    expect((await d.services.gym.getGym(gymId)).name).not.toBe("Changed by a screen");
  });
});

describe("role demo accounts (C-84)", () => {
  const accounts = [
    { key: "memberA", email: "sara@musclehub.com", password: "sara@123", portal: "member", home: "/app" },
    { key: "trainer", email: "bharat@musclehub.com", password: "bharat@123", portal: "trainer", home: "/trainer" },
    { key: "owner", email: "suraj@musclehub.com", password: "suraj@123#2027", portal: "admin", home: "/admin" },
  ] as const;

  it.each(accounts)("$email signs in on the $portal screen with its own password and lands on $home", async (a) => {
    const d = demo();
    const p = personas.find((x) => x.key === a.key)!;
    expect(p.email).toBe(a.email);
    expect(demoPasswordFor(a.email)).toBe(a.password);
    const session = await d.services.auth.signIn({ email: a.email, password: a.password, portal: a.portal });
    expect(session).toMatchObject({ userId: p.userId, email: a.email, staffRoles: p.staffRoles, gymId });
    expect(landingAfterSignIn(session, null)).toBe(a.home);
    expect(landingAfterSignIn(session, "//evil.example/admin")).toBe(a.home);
  });

  it("the owner gets exactly the owner permissions; the trainer gets none of the admin's", async () => {
    const d = demo();
    await d.services.auth.signIn({ email: "suraj@musclehub.com", password: "suraj@123#2027", portal: "admin" });
    expect(await d.services.permissions.myPermissions(gymId)).toEqual([...roleMatrix.owner]);
    await d.services.auth.signOut();
    await d.services.auth.signIn({ email: "bharat@musclehub.com", password: "bharat@123", portal: "trainer" });
    expect(await d.services.permissions.myPermissions(gymId)).toEqual([]);
  });

  it("the shared demo password doesn't open the three accounts", async () => {
    const d = demo();
    for (const a of accounts) await rejects(d.services.auth.signIn({ email: a.email, password: DEMO_PASSWORD }), "INVALID_CREDENTIALS");
    expect(await d.services.auth.getSession()).toBeNull();
  });

  it.each([
    ["sara@musclehub.com", "sara@123", "trainer", "member"],
    ["sara@musclehub.com", "sara@123", "admin", "member"],
    ["bharat@musclehub.com", "bharat@123", "member", "trainer"],
    ["bharat@musclehub.com", "bharat@123", "admin", "trainer"],
    ["suraj@musclehub.com", "suraj@123#2027", "member", "admin"],
    ["suraj@musclehub.com", "suraj@123#2027", "trainer", "admin"],
  ] as const)("%s on the %s screen is refused as a %s account and not signed in", async (email, password, portal, account) => {
    const d = demo();
    const e = await rejects(d.services.auth.signIn({ email, password, portal }), "FORBIDDEN");
    expect(e.details).toEqual({ account, portal });
    expect(await d.services.auth.getSession()).toBeNull();
  });

  it("a wrong password on the wrong screen still says only that the credentials are wrong", async () => {
    const d = demo();
    await rejects(d.services.auth.signIn({ email: "sara@musclehub.com", password: "nope", portal: "admin" }), "INVALID_CREDENTIALS");
  });

  it("reception uses the admin screen; an inactive member may still use the member screen (AU-3)", () => {
    const base = { memberId: null, memberStatus: null };
    expect(canUsePortal({ ...base, staffRoles: ["receptionist"] }, "admin")).toBe(true);
    expect(canUsePortal({ ...base, staffRoles: ["receptionist"] }, "trainer")).toBe(false);
    expect(canUsePortal({ staffRoles: [], memberId: null, memberStatus: "inactive" }, "member")).toBe(true);
    expect(canUsePortal({ ...base, staffRoles: [] }, "member")).toBe(false);
  });
});

describe("mock sign-in (C-53 D1–D3, D7)", () => {
  it.each(personas)("$label signs in with its demo password", async (p) => {
    const d = demo();
    const session = await d.services.auth.signIn({ email: p.email.toUpperCase(), password: demoPasswordFor(p.email) });
    expect(session).toMatchObject({ userId: p.userId, email: p.email, staffRoles: p.staffRoles, gymId });
    expect(session.memberId === null).toBe(p.memberIndex === null);
    expect(session.memberStatus).toBe(p.memberIndex === null ? null : "active");
    expect(await d.services.auth.getSession()).toEqual(session);
  });

  it("gives the same generic error for a wrong password and an unknown email", async () => {
    const d = demo();
    const wrong = await rejects(d.services.auth.signIn({ email: owner.email, password: "nope" }), "INVALID_CREDENTIALS");
    const unknown = await rejects(d.services.auth.signIn({ email: "nobody@example.com", password: DEMO_PASSWORD }), "INVALID_CREDENTIALS");
    expect(wrong.details).toEqual(unknown.details);
  });

  it("stores no password anywhere", async () => {
    const d = demo();
    await d.signIn("owner");
    const saved = [demoKey("data"), demoKey("session"), demoKey("outbox")].map((k) => d.storage.get(k) ?? "").join("");
    for (const p of personas) expect(saved).not.toContain(demoPasswordFor(p.email));
  });

  it("rate-limits after 5 failures in 5 minutes on the demo clock, then lets the person try again", async () => {
    const d = demo();
    for (let i = 0; i < 5; i++) await rejects(d.services.auth.signIn({ email: owner.email, password: "wrong" }), "INVALID_CREDENTIALS");
    await rejects(d.services.auth.signIn({ email: owner.email, password: demoPasswordFor(owner.email) }), "RATE_LIMITED");
    // Another email isn't affected.
    await expect(d.services.auth.signIn({ email: personas[1].email, password: demoPasswordFor(personas[1].email) })).resolves.toBeTruthy();
    d.clock.advance(5 * 60 * 1000);
    await expect(d.services.auth.signIn({ email: owner.email, password: demoPasswordFor(owner.email) })).resolves.toBeTruthy();
  });

  it("expires staff after 12 h idle and members after 30 days idle (AU-4)", async () => {
    const d = demo();
    await d.signIn("receptionist");
    d.clock.advance(12 * 60 * 60 * 1000 - 1000);
    expect(await d.services.auth.getSession()).not.toBeNull();
    await d.services.gym.getGym(gymId); // activity moves the idle clock
    d.clock.advance(12 * 60 * 60 * 1000 - 1000);
    expect(await d.services.auth.getSession()).not.toBeNull();
    d.clock.advance(2000);
    expect(await d.services.auth.getSession()).toBeNull();
    await rejects(d.services.gym.getGym(gymId), "UNAUTHENTICATED");

    await d.signIn("memberA");
    d.clock.advance(29 * 24 * 60 * 60 * 1000);
    expect(await d.services.auth.getSession()).not.toBeNull();
    d.clock.advance(24 * 60 * 60 * 1000);
    expect(await d.services.auth.getSession()).toBeNull();
  });

  it("signs an inactive member in without a member id, so the app can show the notice (AU-3, D7)", async () => {
    const d = demo();
    await d.signIn("owner");
    const meera = d.store.getSnapshot().data.members[0];
    await d.services.members.setStatus(gymId, { memberId: meera.id, status: "inactive", reason: "Demo deactivation" });
    await d.signIn("memberA");
    const s = await d.services.auth.getSession();
    expect(s).toMatchObject({ memberId: null, memberStatus: "inactive" });
    await expect(d.services.members.me(gymId)).resolves.toMatchObject({ status: "inactive" });
    await rejects(d.services.members.myQr(gymId), "MEMBER_INACTIVE");
    await rejects(d.services.memberships.myMemberships(gymId), "MEMBER_INACTIVE");
    await rejects(d.services.payments.myPayments(gymId), "MEMBER_INACTIVE");
  });

  it("tells another tab about sign-in and sign-out", async () => {
    const [one, two] = linkedChannels();
    const storage = memoryStorage();
    const tabA = demo({ storage, sessionChannel: one });
    const tabB = demo({ storage, sessionChannel: two });
    const heard = vi.fn();
    tabB.services.auth.subscribe(heard);
    await tabA.signIn("owner");
    expect(heard).toHaveBeenLastCalledWith(expect.objectContaining({ type: "signed_in" }));
    await tabA.services.auth.signOut();
    expect(heard).toHaveBeenLastCalledWith({ type: "signed_out" });
    expect(await tabB.services.auth.getSession()).toBeNull();
  });

  it("answers a reset request the same way for unknown emails, and records only real ones", async () => {
    const d = demo();
    await expect(d.services.auth.requestReset({ email: "nobody@example.com" })).resolves.toBeUndefined();
    expect(d.devtools.outbox()).toHaveLength(0);
    await d.services.auth.requestReset({ email: owner.email });
    const [entry] = d.devtools.outbox();
    expect(entry).toMatchObject({ template: "password_reset", toEmail: owner.email, status: "queued" });
    const token = entry.payload.token as string;
    await d.services.auth.resetPassword({ token, password: "a-new-password", confirmPassword: "a-new-password" });
    await rejects(d.services.auth.resetPassword({ token, password: "a-new-password", confirmPassword: "a-new-password" }), "VALIDATION");
    // D2: the chosen password was discarded; the demo password still works.
    await expect(d.services.auth.signIn({ email: owner.email, password: demoPasswordFor(owner.email) })).resolves.toBeTruthy();
  });

  describe("reset links expire after 1 hour on the demo clock (C-54)", () => {
    const reset = (d: Demo, token: string) => d.services.auth.resetPassword({ token, password: "a-new-password", confirmPassword: "a-new-password" });
    async function requested() {
      const d = demo();
      await d.services.auth.requestReset({ email: owner.email });
      return { d, token: d.devtools.outbox().at(-1)!.payload.token as string };
    }

    it("accepts a valid link just before the hour is up and marks it used", async () => {
      const { d, token } = await requested();
      d.clock.advance(RESET_LINK_MS - 1000);
      await expect(reset(d, token)).resolves.toBeUndefined();
      expect(d.devtools.outbox().at(-1)!.payload.usedAt).toBe(d.clock.now);
    });

    it("refuses a link at exactly 1 hour and later, saying it expired, and leaves it unused", async () => {
      const { d, token } = await requested();
      d.clock.advance(RESET_LINK_MS);
      const e = await rejects(reset(d, token), "VALIDATION");
      expect(e.details).toMatchObject({ token: "expired", expiredAt: "2026-12-04T06:00:00.000Z" });
      expect(e.fieldErrors?.token).toMatch(/expired/);
      d.clock.advance(24 * 60 * 60 * 1000);
      await rejects(reset(d, token), "VALIDATION");
      expect(d.devtools.outbox().at(-1)!.payload.usedAt).toBeNull();
    });

    it("refuses a reused link even within the hour", async () => {
      const { d, token } = await requested();
      await reset(d, token);
      d.clock.advance(60 * 1000);
      const e = await rejects(reset(d, token), "VALIDATION");
      expect(e.details).toMatchObject({ token: "invalid" });
    });

    it("replaces every earlier unused link when a new one is requested; only the newest works", async () => {
      const { d, token: first } = await requested();
      d.clock.advance(5 * 60 * 1000);
      await d.services.auth.requestReset({ email: owner.email });
      const second = d.devtools.outbox().at(-1)!.payload.token as string;
      d.clock.advance(5 * 60 * 1000);
      await d.services.auth.requestReset({ email: owner.email });
      const third = d.devtools.outbox().at(-1)!.payload.token as string;
      for (const old of [first, second]) {
        const e = await rejects(reset(d, old), "VALIDATION");
        expect(e.details).toMatchObject({ token: "replaced" });
        expect(e.fieldErrors?.token).toMatch(/newer reset link/);
      }
      const resets = d.devtools.outbox().filter((e) => e.template === "password_reset");
      // Each link was replaced when the next one was requested; the newest is still live.
      expect(resets.map((e) => e.payload.supersededAt)).toEqual(["2026-12-04T05:05:00.000Z", "2026-12-04T05:10:00.000Z", null]);
      await expect(reset(d, third)).resolves.toBeUndefined();
    });

    it("leaves a used link used, and other accounts' links alone, when a new one is requested", async () => {
      const { d, token: used } = await requested();
      await reset(d, used);
      const desk = personas.find((p) => p.key === "receptionist")!;
      await d.services.auth.requestReset({ email: desk.email });
      const deskToken = d.devtools.outbox().at(-1)!.payload.token as string;
      await d.services.auth.requestReset({ email: owner.email });
      const resets = d.devtools.outbox().filter((e) => e.template === "password_reset");
      expect(resets[0].payload).toMatchObject({ usedAt: START, supersededAt: null });
      expect((await rejects(reset(d, used), "VALIDATION")).details).toMatchObject({ token: "invalid" });
      await expect(reset(d, deskToken)).resolves.toBeUndefined();
    });

    it("refuses an unknown link", async () => {
      const { d } = await requested();
      expect((await rejects(reset(d, "not-a-real-token"), "VALIDATION")).details).toMatchObject({ token: "invalid" });
    });
  });
});

describe("invites (A-18)", () => {
  async function invited() {
    const d = demo();
    await d.signIn("receptionist");
    const m = d.store.getSnapshot().data.members.find((x) => x.inviteStatus === "not_invited" && x.email && x.status === "active")!;
    await d.services.members.invite(gymId, { memberId: m.id });
    return { d, m, token: () => d.devtools.outbox().at(-1)!.payload.token as string };
  }
  const pw = { password: "chosen-pass-1", confirmPassword: "chosen-pass-1" };

  it("records the invite in the outbox and signs the member in on acceptance", async () => {
    const { d, m, token } = await invited();
    expect(d.devtools.outbox().at(-1)).toMatchObject({ template: "member_invite", toEmail: m.email });
    const session = await d.services.auth.acceptInvite({ token: token(), ...pw });
    expect(session).toMatchObject({ memberId: m.id, memberStatus: "active", staffRoles: [] });
    expect((await d.services.members.me(gymId)).id).toBe(m.id);
    // A used invite can't be used again.
    await rejects(d.services.auth.acceptInvite({ token: token(), ...pw }), "INVITE_EXPIRED");
  });

  it("expires after 7 days, and a resend makes the old link invalid", async () => {
    const { d, m, token } = await invited();
    const first = token();
    await d.services.members.invite(gymId, { memberId: m.id });
    await rejects(d.services.auth.acceptInvite({ token: first, ...pw }), "INVITE_EXPIRED");
    const second = token();
    d.clock.advance(8 * 24 * 60 * 60 * 1000);
    await rejects(d.services.auth.acceptInvite({ token: second, ...pw }), "INVITE_EXPIRED");
  });
});

describe("permissions service", () => {
  it.each([
    ["owner", roleMatrix.owner],
    ["receptionist", roleMatrix.receptionist],
    ["memberA", []],
  ] as const)("%s gets the matrix answer", async (persona, expected) => {
    const d = demo();
    await d.signIn(persona);
    expect(await d.services.permissions.myPermissions(gymId)).toEqual([...expected]);
  });
  it("signed out: no permissions; assertPerm throws FORBIDDEN without the key", async () => {
    const d = demo();
    expect(await d.services.permissions.myPermissions(gymId)).toEqual([]);
    await d.signIn("receptionist");
    await expect(d.services.permissions.assertPerm(gymId, "payments.create")).resolves.toBeUndefined();
    await rejects(d.services.permissions.assertPerm(gymId, "payments.refund"), "FORBIDDEN");
  });
});

describe("staff-issued member onboarding", () => {
  it("requires both consents before any profile changes and retires the temporary password", async () => {
    const d = demo();
    const { auth, members } = d.services;
    const login = { portal: "member" as const, email: firstVisit.email, password: firstVisit.temporary };
    await expect(auth.signIn(login)).resolves.toMatchObject({ onboarding: "password" });
    await rejects(auth.advanceOnboarding("skip"), "FORBIDDEN");
    await rejects(members.updateSelf(gymId, { address: "Not yet" }), "FORBIDDEN");
    const password = "Test-only-password";
    const input = { password, confirmPassword: password, privacy: true, health: true } as const;
    await rejects(auth.setFirstPassword({ ...input, health: false } as never), "VALIDATION");
    await rejects(auth.setFirstPassword({ ...input, privacy: false } as never), "VALIDATION");
    await rejects(auth.setFirstPassword({ ...input, confirmPassword: "wrong" }), "VALIDATION");
    await auth.setFirstPassword(input);
    await rejects(auth.setFirstPassword(input), "FORBIDDEN");
    await rejects(members.updateSelf(gymId, { email: "changed@example.com" } as never), "FORBIDDEN_FIELD");
    await rejects(members.updateSelf(gymId, { dateOfBirth: "2030-01-01" as IsoDate }), "VALIDATION");
    await auth.signOut();
    await rejects(auth.signIn(login), "INVALID_CREDENTIALS");
    await expect(auth.signIn({ ...login, password: DEMO_PASSWORD })).resolves.toMatchObject({ onboarding: "profile" });
    expect(d.storage.get(demoKey("data"))).not.toContain(password);
    await members.updateSelf(gymId, { address: "Demo only" });
    await auth.advanceOnboarding("home");
    await auth.advanceOnboarding("dismiss");
    expect((await auth.getSession())?.onboarding).toBe("skipped");
  });
});
