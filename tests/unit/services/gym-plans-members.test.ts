import { describe, expect, it } from "vitest";
import { publicPlans } from "@/services/fixtures/plans";
import { publicGymProfile } from "@/services/fixtures/gym";
import type { CreateMemberInput } from "@/services/contracts/members";
import type { IsoDate, LocalTime, PlanId } from "@/types/primitives";
import { ANONYMISED_NAME } from "@/services/mock/services/members";
import { demo, gymId, key, rejects } from "./helpers";

const data = (d: ReturnType<typeof demo>) => d.store.getSnapshot().data;
const newMember = (over: Partial<Record<keyof CreateMemberInput, unknown>> = {}) =>
  ({ fullName: "Test Person", phone: "9000099001", email: "test.person@example.com", emergencyContact: {}, idempotencyKey: key(), ...over }) as unknown as CreateMemberInput;

describe("admin directory", () => {
  it("limits account data and exposes cross-member balances only to the owner", async () => {
    const d = demo();
    await d.signIn("owner");
    const owner = await d.services.members.directory(gymId);
    expect(owner.length).toBeGreaterThan(0);
    expect(owner.every((row) => typeof row.balanceDue === "boolean")).toBe(true);
    const excluded = data(d).members.filter((m) => m.isTest || m.anonymizedAt).map((m) => m.id);
    expect(owner.some((row) => excluded.includes(row.id))).toBe(false);
    await d.signIn("receptionist");
    const desk = await d.services.members.directory(gymId);
    expect(desk).toEqual(owner.map((row) => ({ ...row, balanceDue: null, outstanding: null })));
    expect(desk.some((row) => "staffNotes" in row || "qr" in row)).toBe(false);
  });
});

describe("gym and settings (GYM-SETTINGS)", () => {
  it("lets the owner change settings and refuses the receptionist", async () => {
    const d = demo();
    await d.signIn("receptionist");
    await rejects(d.services.gym.updateSettings(gymId, { graceDays: 5 }), "FORBIDDEN");
    await expect(d.services.gym.getSettings(gymId)).resolves.toMatchObject({ gymId });
    await d.signIn("owner");
    await expect(d.services.gym.updateSettings(gymId, { expiringSoonDays: 10 })).resolves.toMatchObject({ expiringSoonDays: 10 });
  });

  it("locks the member code prefix once members exist (C-13)", async () => {
    const d = demo();
    await d.signIn("owner");
    await rejects(d.services.gym.updateSettings(gymId, { memberCodePrefix: "GYM" }), "FORBIDDEN_FIELD");
    await expect(d.services.gym.updateSettings(gymId, { memberCodePrefix: "MH" })).resolves.toMatchObject({ memberCodePrefix: "MH" });
  });

  it("applies a holiday override to dayHours, and removing it restores weekday hours (BR-7)", async () => {
    const d = demo();
    await d.signIn("owner");
    const day = "2026-12-25" as IsoDate; // a Friday: open by weekday
    expect(await d.services.gym.dayHours(gymId, day)).toMatchObject({ isClosed: false, source: "weekday" });
    await d.services.gym.setOverride(gymId, { date: day, isClosed: true, note: "Christmas (demo)" });
    expect(await d.services.gym.dayHours(gymId, day)).toMatchObject({ isClosed: true, source: "override", note: "Christmas (demo)" });
    expect(await d.services.gym.listOverrides(gymId, { from: "2026-12-01" as IsoDate, to: "2026-12-31" as IsoDate })).toHaveLength(1);
    await d.services.gym.removeOverride(gymId, day);
    expect(await d.services.gym.dayHours(gymId, day)).toMatchObject({ source: "weekday" });
    await rejects(d.services.gym.removeOverride(gymId, day), "NOT_FOUND");
  });

  it("applies a grace change on the next read (GS-4)", async () => {
    const d = demo();
    await d.signIn("owner");
    const rahul = data(d).members[1];
    expect((await d.services.memberships.validity(gymId, rahul.id, "2026-12-04" as IsoDate)).status).toBe("grace");
    await d.services.gym.updateSettings(gymId, { graceDays: 0 });
    expect((await d.services.memberships.validity(gymId, rahul.id, "2026-12-04" as IsoDate)).status).toBe("expired");
  });

  it("sets weekly hours (closing after opening, C-04)", async () => {
    const d = demo();
    await d.signIn("owner");
    const week = [1, 2, 3, 4, 5, 6, 7].map((weekday) => (weekday === 7 ? { weekday, isClosed: true } : { weekday, isClosed: false, opensAt: "07:00", closesAt: "21:00" }));
    const saved = await d.services.gym.setHours(gymId, week as never);
    expect(saved[0]).toEqual({ weekday: 1, isClosed: false, opensAt: "07:00" as LocalTime, closesAt: "21:00" as LocalTime });
    await rejects(d.services.gym.setHours(gymId, week.slice(0, 6) as never), "VALIDATION");
  });

  it("never touches the website's server-safe fixtures (C-49)", async () => {
    const before = JSON.stringify([publicPlans, publicGymProfile]);
    const d = demo();
    await d.signIn("owner");
    await d.services.gym.updateProfile(gymId, { ...data(d).gym, name: "Renamed in demo" } as never);
    await d.services.plans.update(gymId, { planId: publicPlans[0].id, plan: { ...data(d).plans[0], name: "Edited in demo", price: 99_900 } as never });
    expect(JSON.stringify([publicPlans, publicGymProfile])).toBe(before);
  });
});

describe("plans (MEMBERSHIPS §3)", () => {
  const plan = { name: "Student monthly", description: null, durationUnit: "month", durationValue: 1, price: null, maxFreezeDays: 0, maxFreezeCount: 0, isPublic: false, highlight: false, features: [], sortOrder: 9 };

  it("lets the owner manage plans; the receptionist can't", async () => {
    const d = demo();
    await d.signIn("receptionist");
    await rejects(d.services.plans.create(gymId, plan as never), "FORBIDDEN");
    await d.signIn("owner");
    const created = await d.services.plans.create(gymId, plan as never);
    expect(created).toMatchObject({ isActive: true, price: null });
    await expect(d.services.plans.setActive(gymId, { planId: created.id, isActive: false })).resolves.toMatchObject({ isActive: false });
  });

  it("can't sell an unpriced plan (MS-11), and edits don't change sold memberships (A-20)", async () => {
    const d = demo();
    await d.signIn("owner");
    const unpriced = await d.services.plans.create(gymId, plan as never);
    const member = await d.services.members.create(gymId, newMember());
    await rejects(d.services.memberships.sell(gymId, { memberId: member.id, planId: unpriced.id, startDate: "2026-12-04" as IsoDate, idempotencyKey: key() } as never), "PRICE_NOT_SET");
    const sold = data(d).memberships[0];
    const before = structuredClone(sold.planSnapshot);
    const p = data(d).plans.find((x) => x.id === sold.planId)!;
    await d.services.plans.update(gymId, { planId: p.id, plan: { ...p, price: 1 } as never });
    expect(data(d).memberships[0].planSnapshot).toEqual(before);
  });

  it("shows members active plans only (C-53 D6)", async () => {
    const d = demo();
    await d.signIn("owner");
    await d.services.plans.setActive(gymId, { planId: publicPlans[0].id, isActive: false });
    await d.signIn("memberA");
    const seen = await d.services.plans.list(gymId);
    expect(seen.map((x) => x.id)).not.toContain(publicPlans[0].id);
    expect(seen.length).toBe(publicPlans.length - 1);
  });

  it("replaces a plan's preset discounts", async () => {
    const d = demo();
    await d.signIn("owner");
    const planId = publicPlans[1].id as PlanId;
    const saved = await d.services.plans.setDiscounts(gymId, { planId, discounts: [{ label: "Festival", isActive: true, discount: { kind: "amount", value: 20_000 } }] as never });
    expect(saved).toHaveLength(1);
    await d.signIn("receptionist");
    expect(await d.services.plans.discounts(gymId, planId)).toEqual(saved);
  });
});

describe("members (MEMBER-MANAGEMENT)", () => {
  it("issues the next code and a QR, with no gaps after a reload (MM-1, MM-2)", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const first = await d.services.members.create(gymId, newMember());
    expect(first.memberCode).toBe("MH-00041");
    const reloaded = demo({ storage: d.storage });
    await reloaded.signIn("receptionist");
    const second = await reloaded.services.members.create(gymId, newMember({ email: "second@example.com", phone: "9000099002" }));
    expect(second.memberCode).toBe("MH-00042");
    expect(data(reloaded).qrCredentials.filter((q) => q.memberId === second.id && q.isActive)).toHaveLength(1);
  });

  it("replays a double submit and refuses a reused key with other details", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const input = newMember();
    const a = await d.services.members.create(gymId, input);
    const b = await d.services.members.create(gymId, input);
    expect(b).toEqual(a);
    expect(data(d).members).toHaveLength(41);
    await rejects(d.services.members.create(gymId, { ...input, fullName: "Someone Else" }), "IDEMPOTENCY_KEY_REUSED");
  });

  it("refuses a duplicate email (case-insensitive) and a DOB in the future", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const taken = data(d).members.find((m) => m.email)!.email!;
    await rejects(d.services.members.create(gymId, newMember({ email: taken.toUpperCase() })), "DUPLICATE_EMAIL");
    await rejects(d.services.members.create(gymId, newMember({ dateOfBirth: "2027-01-01" })), "VALIDATION");
  });

  it.each([
    ["Sara", 1],
    ["MH-00002", 1],
    ["00001", 1],
    ["sara@musclehub.com", 1],
  ])("searches by name, code, last 4+ phone digits and email: %s", async (query, count) => {
    const d = demo();
    await d.signIn("receptionist");
    const hits = await d.services.members.search(gymId, { query } as never);
    expect(hits).toHaveLength(count);
    expect(hits[0]).not.toHaveProperty("staffNotes");
    expect(JSON.stringify(hits)).not.toMatch(/mh1_/);
  });

  it("shows staff notes only to staff with the permission, and never to the member (MM-6)", async () => {
    const d = demo();
    await d.signIn("owner");
    const withNotes = data(d).members.find((m) => m.staffNotes)!;
    expect((await d.services.members.detail(gymId, withNotes.id)).staffNotes).toBe(withNotes.staffNotes);
    await d.signIn("memberA");
    const me = await d.services.members.me(gymId);
    expect(me).not.toHaveProperty("staffNotes");
    expect(me).not.toHaveProperty("isTest");
    await rejects(d.services.members.detail(gymId, withNotes.id), "FORBIDDEN");
  });

  it("limits a member's self-edit to phone and emergency contact (MM-5)", async () => {
    const d = demo();
    await d.signIn("memberA");
    await expect(d.services.members.updateSelf(gymId, { phone: "9000088888" as never })).resolves.toMatchObject({ phone: "+919000088888" });
    await rejects(d.services.members.updateSelf(gymId, { fullName: "New Name" } as never), "FORBIDDEN_FIELD");
  });

  it("gives members their own QR only; staff need qr.print for another's", async () => {
    const d = demo();
    await d.signIn("memberA");
    const mine = await d.services.members.myQr(gymId);
    expect(mine.token).toMatch(/^mh1_[A-Za-z0-9_-]{43}$/);
    await rejects(d.services.members.staffQr(gymId, data(d).members[1].id), "FORBIDDEN");
    await d.signIn("receptionist");
    const regenerated = await d.services.members.regenerateQr(gymId, { memberId: data(d).members[0].id, reason: "Phone lost (demo)" });
    expect(regenerated.token).not.toBe(mine.token);
    expect(data(d).qrCredentials.filter((q) => q.memberId === data(d).members[0].id && q.isActive)).toHaveLength(1);
  });

  it("anonymises (owner only), refusing while checked in, keeping payments and attendance (MM-7)", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const m = data(d).members[0];
    await rejects(d.services.members.anonymize(gymId, { memberId: m.id, reason: "Erasure request" }), "FORBIDDEN");
    await d.services.attendance.checkIn(gymId, { memberId: m.id, requestId: key() } as never);
    await d.signIn("owner");
    await rejects(d.services.members.anonymize(gymId, { memberId: m.id, reason: "Erasure request" }), "HAS_OPEN_SESSION");
    const open = data(d).sessions.find((s) => s.memberId === m.id && s.status === "open")!;
    await d.services.attendance.checkOut(gymId, { sessionId: open.id, source: "manual_staff" });
    const counts = () => [data(d).payments.filter((p) => p.memberId === m.id).length, data(d).sessions.filter((s) => s.memberId === m.id).length];
    const before = counts();
    await d.services.members.anonymize(gymId, { memberId: m.id, reason: "Erasure request" });
    const after = data(d).members[0];
    expect(after).toMatchObject({ fullName: ANONYMISED_NAME, email: null, dateOfBirth: null, photoPath: null, staffNotes: null, userId: null, status: "inactive" });
    expect(counts()).toEqual(before);
    expect(data(d).qrCredentials.some((q) => q.memberId === m.id && q.isActive)).toBe(false);
    await rejects(d.services.auth.signIn({ email: "sara@musclehub.com", password: "sara@123" }), "INVALID_CREDENTIALS");
  });

  it("clears the phone to null on anonymisation; no placeholder number anywhere (MM-7, C-54)", async () => {
    const d = demo();
    await d.signIn("owner");
    const m = data(d).members[5];
    const oldPhone = m.phone!;
    const emergency = m.emergencyContact.phone;
    await d.services.members.anonymize(gymId, { memberId: m.id, reason: "Erasure request" });
    expect(data(d).members[5]).toMatchObject({ phone: null, emergencyContact: { name: null, phone: null } });
    const detail = await d.services.members.detail(gymId, m.id);
    expect(detail.phone).toBeNull();
    const stored = JSON.stringify(data(d).members[5]);
    expect(stored).not.toContain(oldPhone);
    if (emergency) expect(stored).not.toContain(emergency);
    expect(stored).not.toMatch(/\+91\d{10}/);
    // Search and lists leave anonymised members out, so their rows always carry a phone.
    expect(await d.services.members.search(gymId, { query: oldPhone.slice(-6), limit: 10 })).toEqual([]);
    expect(await d.services.members.search(gymId, { query: ANONYMISED_NAME, limit: 10 })).toEqual([]);
    const page = await d.services.members.list(gymId, { includeTest: true }, { limit: 100 });
    expect(page.items.some((h) => h.id === m.id)).toBe(false);
    expect(page.items.every((h) => typeof h.phone === "string")).toBe(true);
    // The saved data with a null phone loads again (it isn't treated as damaged and rebuilt).
    const reopened = demo({ storage: d.storage });
    expect(reopened.store.getSnapshot().data.members.find((x) => x.id === m.id)).toMatchObject({ phone: null, anonymizedAt: expect.any(String) });
    await rejects(d.services.members.update(gymId, { memberId: m.id, patch: { phone: "9000011111" } } as never), "FORBIDDEN_FIELD");
  });

  it("records an invite in the outbox (not sent) and needs an email", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const noEmail = await d.services.members.create(gymId, newMember({ email: null }));
    await rejects(d.services.members.invite(gymId, { memberId: noEmail.id }), "VALIDATION");
    const withEmail = await d.services.members.create(gymId, newMember({ email: "invite.me@example.com", phone: "9000099003" }));
    await expect(d.services.members.invite(gymId, { memberId: withEmail.id })).resolves.toMatchObject({ inviteStatus: "invited" });
    expect(d.devtools.outbox()).toEqual([expect.objectContaining({ template: "member_invite", toEmail: "invite.me@example.com", status: "queued", sentAt: null })]);
  });

  it("lists with filters and paging", async () => {
    const d = demo();
    await d.signIn("receptionist");
    const first = await d.services.members.list(gymId, { status: "active" } as never, { limit: 10 });
    expect(first.items).toHaveLength(10);
    expect(first.nextCursor).toBe("10");
    const all = await d.services.members.list(gymId, {} as never, { limit: 100 });
    expect(all.items).toHaveLength(40);
    const inactive = await d.services.members.list(gymId, { status: "inactive" } as never, { limit: 100 });
    expect(inactive.items.every((m) => m.status === "inactive")).toBe(true);
    const due = await d.services.members.list(gymId, { balanceDue: true } as never, { limit: 100 });
    expect(due.items.length).toBeGreaterThan(0);
  });
});

describe("member account isolation", () => {
  it("keeps this week's goal unchanged and limits the download to the signed-in member", async () => {
    const d = demo();
    await d.signIn("memberA");
    const me = await d.services.members.me(gymId);
    await d.services.progress.setWeeklyGoal(gymId, { weeklyWorkoutGoal: 5 });
    expect((await d.services.progress.goals(gymId,me.id)).weeklyWorkoutGoal).toBe(5);
    expect((await d.services.progress.memberStreaks(gymId,me.id)).weeklyGoal.target).toBe(3);
    await rejects(d.services.progress.setWeeklyGoal(gymId,{weeklyWorkoutGoal:8}),"VALIDATION");
    const exported = JSON.parse(await d.services.memberAccount.download(gymId));
    expect(exported.profile.id).toBe(me.id);
    expect(exported.profile).not.toHaveProperty("staffNotes");
    expect(exported.visits).toHaveLength(d.store.getSnapshot().data.sessions.filter((s) => s.memberId === me.id && s.status !== "voided").length);
    const alerts = await d.services.notifications.myNotifications(gymId,{});
    const id = alerts.items[0].id;
    await d.signIn("memberB");
    await rejects(d.services.notifications.markRead(gymId,{ notificationIds:[id] }),"NOT_FOUND");
    await rejects(d.services.progress.goals(gymId,me.id),"FORBIDDEN");
  });
});
