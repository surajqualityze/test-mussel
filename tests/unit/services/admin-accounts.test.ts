import { describe, expect, it } from "vitest";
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
