import { describe, expect, it } from "vitest";
import { DEMO_PASSWORD, demoPasswordFor } from "@/services/fixtures/demo-password";
import { demo, gymId, rejects } from "./helpers";

const profile = {
  fullName: "Registration Test",
  email: "registration@example.com",
  password: "StartHere948",
  emergencyContact: {},
};
const login = (password: string) => ({ email: profile.email, password, portal: "member" as const });

describe("gym-issued credentials", { timeout: 30000 }, () => {
  it("registers without phone or membership, restricts setup and replaces the temporary password", async () => {
    const d = demo();
    const { members, auth } = d.services;
    await d.signIn("receptionist");
    const account = await members.register(gymId, profile);
    expect((await members.detail(gymId, account.id)).validity.status).toBe("none");
    await rejects(members.register(gymId, profile), "DUPLICATE_EMAIL");
    await expect(auth.signIn(login(profile.password))).resolves.toMatchObject({ onboarding: "password" });
    await rejects(members.me(gymId), "FORBIDDEN");
    const password = "NewSecret943";
    await auth.setFirstPassword({ password, confirmPassword: password, privacy: true, health: true });
    await rejects(auth.signIn(login(profile.password)), "INVALID_CREDENTIALS");
    await expect(auth.signIn(login(password))).resolves.toMatchObject({ onboarding: "profile" });
    await d.signIn("receptionist");
    await rejects(members.setStatus(gymId, { memberId: account.id, status: "inactive", reason: "Owner only" }), "FORBIDDEN");
    const next = "IssueAgain492";
    await members.issuePassword(gymId, account.id, next);
    await rejects(auth.signIn(login(password)), "INVALID_CREDENTIALS");
    await expect(auth.signIn(login(next))).resolves.toMatchObject({ onboarding: "password" });
    for (const secret of [next, password, profile.password]) expect(JSON.stringify(d.store.getSnapshot())).not.toContain(secret);
  });

  it("lets a member with their own password change it again and again", async () => {
    const d = demo();
    const { members, auth, memberAccount } = d.services;
    const [first, second, third] = ["NewSecret943", "SecondPass61", "ThirdPass827"];
    const change = (current: string, password: string, confirmPassword = password) =>
      memberAccount.update(gymId, { type: "password", current, password, confirmPassword });
    await d.signIn("receptionist");
    await members.register(gymId, profile);
    await auth.signIn(login(profile.password));
    await rejects(change(profile.password, second), "FORBIDDEN"); // the temporary password is replaced at set-up only
    await auth.setFirstPassword({ password: first, confirmPassword: first, privacy: true, health: true });
    expect((await memberAccount.settings(gymId)).ownPassword).toBe(true);

    for (const wrong of ["NotMyPass123", DEMO_PASSWORD, profile.password]) await rejects(change(wrong, second), "INVALID_CREDENTIALS");
    await rejects(change(first, second, third), "VALIDATION");
    await rejects(change(first, first), "VALIDATION");
    await rejects(change(first, "short"), "VALIDATION");
    await expect(auth.signIn(login(first))).resolves.toBeTruthy(); // nothing refused was saved

    await change(first, second);
    await expect(members.me(gymId)).resolves.toMatchObject({ fullName: profile.fullName }); // still signed in
    await rejects(auth.signIn(login(first)), "INVALID_CREDENTIALS");
    await expect(auth.signIn(login(second))).resolves.toBeTruthy();

    await rejects(change(first, third), "INVALID_CREDENTIALS");
    await change(second, third);
    await rejects(auth.signIn(login(second)), "INVALID_CREDENTIALS");
    await expect(auth.signIn(login(third))).resolves.toBeTruthy();
    for (const secret of [first, second, third]) expect(JSON.stringify(d.store.getSnapshot())).not.toContain(secret);
  });

  it("saves only one of two password changes sent together", async () => {
    const d = demo();
    const { members, auth, memberAccount } = d.services;
    const first = "NewSecret943";
    await d.signIn("receptionist");
    await members.register(gymId, profile);
    await auth.signIn(login(profile.password));
    await auth.setFirstPassword({ password: first, confirmPassword: first, privacy: true, health: true });
    const results = await Promise.allSettled(["SecondPass61", "ThirdPass827"].map((password) =>
      memberAccount.update(gymId, { type: "password", current: first, password, confirmPassword: password })));
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("keeps the published demo passwords working (C-53 D2)", async () => {
    const d = demo();
    const { auth, memberAccount } = d.services;
    const member = { email: "sara@musclehub.com", password: demoPasswordFor("sara@musclehub.com"), portal: "member" as const };
    await auth.signIn(member);
    expect((await memberAccount.settings(gymId)).ownPassword).toBe(false);
    const next = { password: "SecondPass61", confirmPassword: "SecondPass61" };
    await rejects(memberAccount.update(gymId, { type: "password", current: "NotMyPass123", ...next }), "INVALID_CREDENTIALS");
    await memberAccount.update(gymId, { type: "password", current: member.password, ...next });
    await expect(auth.signIn(member)).resolves.toBeTruthy();
  });

  it("expires at seven days, reissues atomically and keeps account access independent", async () => {
    const d = demo();
    const { members, auth } = d.services;
    await d.signIn("owner");
    const account = await members.register(gymId, profile);
    d.clock.set(account.expiresAt);
    await rejects(auth.signIn(login(profile.password)), "INVALID_CREDENTIALS");
    await d.signIn("owner");
    expect((await members.directory(gymId)).find((m) => m.id === account.id)?.account.state).toBe("expired");
    const password = "AnotherPass36";
    await members.issuePassword(gymId, account.id, password);
    await rejects(members.issuePassword(gymId, account.id, "short"), "VALIDATION");
    await members.setStatus(gymId, { memberId: account.id, status: "inactive", reason: "Owner request" });
    await rejects(auth.signIn(login(password)), "INVALID_CREDENTIALS");
    await d.signIn("owner");
    await members.setStatus(gymId, { memberId: account.id, status: "active", reason: "Owner review" });
    expect((await members.directory(gymId)).find((m) => m.id === account.id)?.account.state).toBe("revoked");
    await rejects(auth.signIn(login(password)), "INVALID_CREDENTIALS");
    await d.signIn("owner");
    const replacement = "FreshCredential723";
    await members.issuePassword(gymId, account.id, replacement);
    await members.update(gymId, { memberId: account.id, patch: { email: "changed@example.com" } });
    await rejects(auth.signIn(login(password)), "INVALID_CREDENTIALS");
    await expect(auth.signIn({ ...login(replacement), email: "changed@example.com" })).resolves.toMatchObject({
      memberId: account.id,
    });
  });
});
