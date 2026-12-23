// MOCK RUNTIME: UI emulation only. The authoritative implementation is Supabase Auth (Phase 1B).
//
// MockAuthService (AUTHENTICATION §5, FRONTEND-DATA-STRATEGY §6). Mock sign-in protects
// nothing: the demo passwords are public values in the client bundle, the session sits in
// `localStorage` and dev tools can change it. No password is ever stored (C-53 D1, D2, C-84).
// Idle expiry, the sign-in rate limit and reset-link expiry (C-54) are emulated on the demo
// clock (D3); owner MFA is not.

import { accountKind, canUsePortal } from "@/lib/auth/portals";
import { firstPasswordSchema, acceptInviteSchema, requestResetSchema, resetPasswordSchema, signInSchema, trainerSignInSchema, type AuthService } from "@/services/contracts/auth";
import { createMemberIn } from "./members";
import { DEMO_PASSWORD, demoPasswordFor, firstTrainerVisit, firstVisit, trainerStates } from "@/services/fixtures/demo-password";
import { newTrainer } from "@/services/fixtures/trainer";
import type { Session, SessionChange } from "@/types/domain/identity";
import type { IsoInstant, MemberId, UserId } from "@/types/primitives";
import { addDays, daysBetween, gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import { addToOutbox, linkToken, readOutbox, writeOutbox } from "../runtime/outbox";
import type { Runtime } from "../runtime/context";

/** AUTHENTICATION §3 (C-53 D3): 5 failed attempts per email in 5 minutes. */
export const SIGN_IN_ATTEMPTS = 5;
export const SIGN_IN_WINDOW_MS = 5 * 60 * 1000;
/** For the trainer's first password: it must differ from the one the gym gave. */
export const isTrainerTemporaryPassword = (password: string) => password.toLowerCase() === firstTrainerVisit.temporary.toLowerCase();
/** Usernames of demo trainers whose records are only written once they sign in: they work, and are taken, from the start. */
export const DEFAULT_USERNAMES: Readonly<Record<string, string>> = { "bharat.trains": "bharat@musclehub.com", ...Object.fromEntries(Object.entries(trainerStates).map(([email, s]) => [s.username, email])) };
/** A-18: invites expire after 7 days; resending invalidates the earlier link. */
export const INVITE_DAYS = 7;
/**
 * C-54: reset links work once, for 1 hour on the demo clock, and a new request replaces every
 * earlier unused link. The 1 hour is an approved, configurable assumption: change it here for the
 * demo; in Phase 1B it is the hosted auth's email-link lifetime setting, to be confirmed then.
 */
export const RESET_LINK_MS = 60 * 60 * 1000;

/** C-53 D2: check current credentials without changing the public demo password. */
export function verifyDemoPassword(email: string, password: string) {
  if (password !== demoPasswordFor(email)) fail("INVALID_CREDENTIALS");
}

export function createMockAuthService(rt: Runtime): AuthService {
  const changeFor = (session: Session | null): SessionChange => (session ? { type: "signed_in", session } : { type: "signed_out" });

  function start(userId: UserId, now: IsoInstant): Session {
    const state = rt.sessionState();
    const stored = { userId, gymId: rt.data().gym.id, signedInAt: now, lastActiveAt: now };
    const found = rt.sessionFor(rt.data(), stored);
    if (!found) fail("INVALID_CREDENTIALS");
    rt.saveSession({ ...state, session: stored }, true);
    return found.session;
  }

  /** The owner-created trainer account, and one per account state, exist once someone signs in to them. */
  function loadTrainerFixture(email: string, password: string, now: IsoInstant) {
    if (rt.data().users.some((u) => u.email === email)) return;
    const first = email === firstTrainerVisit.email && password === firstTrainerVisit.temporary;
    const state = password === DEMO_PASSWORD ? Object.entries(trainerStates).find(([key]) => key === email)?.[1] : undefined;
    if (!first && !state) return;
    rt.write((d) => {
      const id = rt.newId() as UserId;
      d.staff.push({ gymId: d.gym.id, userId: id, role: "trainer", isActive: true });
      d.users.push({
        id, email, fullName: state?.fullName ?? firstTrainerVisit.fullName, memberId: null, staffRoles: ["trainer"],
        ...(first && { onboarding: "password" as const }), trainer: newTrainer(now, state?.status, state?.username),
      });
    });
  }

  return {
    async getSession() {
      // Reads the saved session only (no network in Phase 1B either), so no latency or faults.
      return rt.currentSession(rt.clock().now())?.session ?? null;
    },

    async signIn(input) {
      await rt.enter();
      const { email: typed, password, portal } = rt.parse(input.portal === "trainer" ? trainerSignInSchema : signInSchema, input);
      // SA-09: a username stands for its account's email. An unknown one fails like any wrong detail.
      const email = typed.includes("@") ? typed : (rt.data().users.find((u) => u.trainer?.profile.username === typed)?.email ?? DEFAULT_USERNAMES[typed] ?? typed);
      const now = rt.clock().now();
      const state = rt.sessionState();
      const recent = (state.failures[email] ?? []).filter((t) => Date.parse(now) - Date.parse(t) < SIGN_IN_WINDOW_MS);
      if (recent.length >= SIGN_IN_ATTEMPTS) fail("RATE_LIMITED", { retryAfterSeconds: Math.ceil((SIGN_IN_WINDOW_MS - (Date.parse(now) - Date.parse(recent[0]))) / 1000) });
      // Load the single gym-issued first-visit fixture on demand so existing demos keep their data.
      if (portal === "member" && email === firstVisit.email && password === firstVisit.temporary &&
          !rt.data().users.some((u) => u.email === email) && !rt.data().members.some((m) => m.email === email)) {
        rt.write((d) => {
          const owner = d.users.find((u) => u.staffRoles.includes("owner"));
          if (!owner) fail("INVALID_CREDENTIALS");
          const member = createMemberIn(rt, d, {
            fullName: firstVisit.fullName, email, phone: null, dateOfBirth: null,
            gender: null, emergencyContact: { name: null, phone: null }, address: null, healthConsent: false, staffNotes: null,
          }, { user: owner, today: rt.clock().today(), now, can: () => false });
          member.userId = rt.newId() as UserId;
          member.inviteStatus = "accepted";
          d.users.push({ id: member.userId, email, fullName: member.fullName, memberId: member.id, staffRoles: [], onboarding: "password" });
        });
      }
      if (portal === "trainer") loadTrainerFixture(email, password, now);
      const user = rt.data().users.find((u) => u.email === email);
      const usable = user && rt.sessionFor(rt.data(), { userId: user.id, gymId: rt.data().gym.id, signedInAt: now, lastActiveAt: now });
      // One generic error whether the email or the password was wrong (no account enumeration).
      if (!usable || password !== (user?.onboarding === "password" ? (user.trainer ? firstTrainerVisit : firstVisit).temporary : demoPasswordFor(email))) {
        rt.saveSession({ ...state, failures: { ...state.failures, [email]: [...recent, now] } }, false);
        fail("INVALID_CREDENTIALS", { attemptsLeft: SIGN_IN_ATTEMPTS - recent.length - 1 });
      }
      const { [email]: _cleared, ...failures } = state.failures;
      void _cleared;
      rt.saveSession({ ...state, failures }, false);
      // Right credentials, wrong screen: say which kind of account it is, and don't sign in (C-84).
      if (portal && !canUsePortal(usable.session, portal)) fail("FORBIDDEN", { account: accountKind(usable.session), portal });
      return start(user.id, now);
    },

    async setFirstPassword(input) {
      await rt.enter();
      const a = rt.actor(rt.data().gym.id);
      const { password } = rt.parse(firstPasswordSchema, input);
      if (password === firstVisit.temporary || ["1234567890", "password123", "qwerty12345"].includes(password.toLowerCase())) {
        fail("VALIDATION", undefined, { password: "Choose a different, less common password." });
      }
      // C-53 D2 discards the submitted password. Persist only the two consent timestamps and step.
      rt.write((d) => {
        const user = d.users.find((u) => u.id === a.user.id);
        const member = d.members.find((m) => m.userId === a.user.id);
        if (user?.onboarding !== "password" || member?.status !== "active") fail("FORBIDDEN");
        member.healthConsentAt = a.now;
        user.privacyConsentAt = a.now;
        user.onboarding = "profile";
      });
    },

    async advanceOnboarding(action) {
      await rt.enter();
      const a = rt.actor(rt.data().gym.id);
      rt.write((d) => {
        const user = d.users.find((u) => u.id === a.user.id);
        if (!user || a.member?.status !== "active") fail("FORBIDDEN");
        if (action === "skip" && user.onboarding === "profile") user.onboarding = "skipped";
        else if (action === "resume" && user.onboarding === "skipped") user.onboarding = "profile";
        else if (action === "home" && user.onboarding === "saved") user.onboarding = "welcome";
        else if (action === "dismiss" && user.onboarding === "welcome") {
          const m = a.member;
          if (m.gender && m.dateOfBirth && m.phone && m.address && m.photoPath && m.emergencyContact.name && m.emergencyContact.phone && m.emergencyContact.relationship) delete user.onboarding;
          else user.onboarding = "skipped";
        }
        else fail("FORBIDDEN");
      });
    },

    async signOut() {
      const state = rt.sessionState();
      rt.saveSession({ ...state, session: null }, state.session !== null);
    },

    async requestReset(input) {
      await rt.enter();
      const { email } = rt.parse(requestResetSchema, input);
      const user = rt.data().users.find((u) => u.email === email);
      // Always resolves the same way; the outbox only gets an entry when the account exists.
      if (user) {
        const now = rt.clock().now();
        // C-54: a new link replaces every earlier unused link for this account.
        const outbox = readOutbox(rt.storage);
        const replaced = outbox.map((e) =>
          e.template === "password_reset" && e.payload.userId === user.id && !e.payload.usedAt && !e.payload.supersededAt ? { ...e, payload: { ...e.payload, supersededAt: now } } : e,
        );
        writeOutbox(rt.storage, replaced);
        const resetToken = linkToken(rt.randomBytes);
        addToOutbox(rt.storage, {
          id: rt.newId(),
          gymId: rt.data().gym.id,
          toEmail: email,
          template: "password_reset",
          payload: { token: resetToken, link: `${user.staffRoles.length === 1 && user.staffRoles[0] === "trainer" ? "/trainer/reset" : "/auth/reset"}?token=${resetToken}`, userId: user.id, usedAt: null, supersededAt: null, demoNotice: "Demo only: this email was not sent." },
          now,
        });
      }
    },

    async resetPassword(input) {
      await rt.enter();
      const { token } = rt.parse(resetPasswordSchema, input);
      const outbox = readOutbox(rt.storage);
      const entry = outbox.find((e) => e.template === "password_reset" && e.payload.token === token);
      if (!entry || entry.payload.usedAt) fail("VALIDATION", { token: "invalid" }, { token: "This reset link is invalid or has already been used." });
      if (entry.payload.supersededAt) fail("VALIDATION", { token: "replaced" }, { token: "A newer reset link was sent. Use the link in the latest email." });
      const now = rt.clock().now();
      const expiresAt = new Date(Date.parse(entry.createdAt) + RESET_LINK_MS).toISOString();
      // Exactly 1 hour after it was sent, the link has expired.
      if (Date.parse(now) >= Date.parse(expiresAt)) fail("VALIDATION", { token: "expired", expiredAt: expiresAt }, { token: "This reset link has expired. Request a new one." });
      // The new password is checked by the schema and then discarded (C-53 D2).
      writeOutbox(rt.storage, outbox.map((e) => (e.id === entry.id ? { ...e, payload: { ...e.payload, usedAt: now } } : e)));
    },

    async acceptInvite(input) {
      await rt.enter();
      const { token } = rt.parse(acceptInviteSchema, input);
      const c = rt.clock();
      const now = c.now();
      const invites = readOutbox(rt.storage).filter((e) => e.template === "member_invite");
      const entry = invites.find((e) => e.payload.token === token);
      if (!entry) fail("VALIDATION", { token: "invalid" }, { token: "This invite link is invalid." });
      const memberId = entry.payload.memberId as MemberId;
      // The outbox is append-only, so the last entry for the member is the newest link.
      const latest = invites.filter((e) => e.payload.memberId === memberId).at(-1)!;
      const member = rt.data().members.find((m) => m.id === memberId);
      if (!member || member.anonymizedAt !== null || member.status !== "active") fail("INVITE_EXPIRED");
      if (member.inviteStatus === "accepted") fail("INVITE_EXPIRED", { alreadyAccepted: true });
      if (latest.id !== entry.id) fail("INVITE_EXPIRED", { replacedByNewerInvite: true });
      if (daysBetween(gymDate(entry.createdAt), c.today()) > INVITE_DAYS) fail("INVITE_EXPIRED", { expiredOn: addDays(gymDate(entry.createdAt), INVITE_DAYS) });
      const userId = rt.newId() as UserId;
      rt.write((draft) => {
        const m = draft.members.find((x) => x.id === memberId)!;
        if (!m.email || draft.users.some((u) => u.email === m.email)) fail("DUPLICATE_EMAIL");
        draft.users.push({ id: userId, email: m.email, fullName: m.fullName, staffRoles: [], memberId: m.id });
        m.userId = userId;
        m.inviteStatus = "accepted";
        m.updatedAt = now;
      });
      // The chosen password is discarded (D2): the account signs in with the demo password.
      return start(userId, now);
    },

    subscribe(onChange) {
      let last = rt.currentSession(rt.clock().now())?.session ?? null;
      return rt.onSessionChange(() => {
        const next = rt.currentSession(rt.clock().now())?.session ?? null;
        if (JSON.stringify(next && { ...next, expiresAt: null }) === JSON.stringify(last && { ...last, expiresAt: null })) return;
        last = next;
        onChange(changeFor(next));
      });
    },
  };
}
