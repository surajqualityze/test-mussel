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
import { expiredInvite, trainerInvite } from "../rules/invites";
import { deskInviteSchema } from "@/services/contracts/staff";
import { deriveCredential } from "../rules/credentials";
import { DEMO_PASSWORD, demoPasswordFor, firstVisit } from "@/services/fixtures/demo-password";
import { trainerStates } from "@/services/fixtures/people";
import { snapshot } from "./coaching";
import type { Session, SessionChange } from "@/types/domain/identity";
import type { IsoInstant, LocalTime, MemberId, UserId } from "@/types/primitives";
import { addDays, daysBetween, gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import { addToOutbox, linkToken, readOutbox, writeOutbox } from "../runtime/outbox";
import type { Runtime } from "../runtime/context";
import type { UserRecord } from "../store/records";

/** AUTHENTICATION §3 (C-53 D3): 5 failed attempts per email in 5 minutes. */
export const SIGN_IN_ATTEMPTS = 5;
export const SIGN_IN_WINDOW_MS = 5 * 60 * 1000;
/** A-18: invites expire after 7 days; resending invalidates the earlier link. */
export const INVITE_DAYS = 7;
/**
 * C-54: reset links work once, for 1 hour on the demo clock, and a new request replaces every
 * earlier unused link. The 1 hour is an approved, configurable assumption: change it here for the
 * demo; in Phase 1B it is the hosted auth's email-link lifetime setting, to be confirmed then.
 */
export const RESET_LINK_MS = 60 * 60 * 1000;

/** The account's own password, or its published demo password when it has none of its own (C-53 D2). */
export async function verifyPassword(user: UserRecord, password: string) {
  const own = user.credential;
  const valid = own ? (await deriveCredential(password, own.salt)).digest === own.digest : password === demoPasswordFor(user.email);
  if (!valid) fail("INVALID_CREDENTIALS");
}

export function createMockAuthService(rt: Runtime): AuthService {
  const changeFor = (session: Session | null): SessionChange => (session ? { type: "signed_in", session } : { type: "signed_out" });

  function start(userId: UserId, now: IsoInstant): Session {
    const state = rt.sessionState();
    const version = rt.data().users.find((u) => u.id === userId)?.credential?.salt;
    const stored = { userId, gymId: rt.data().gym.id, signedInAt: now, lastActiveAt: now, ...(version && { credentialVersion: version }) };
    const found = rt.sessionFor(rt.data(), stored);
    if (!found) fail("INVALID_CREDENTIALS");
    rt.saveSession({ ...state, session: stored }, true);
    return found.session;
  }

  /** SA-09: the account a username belongs to. Unknown and still-invited ones stay as typed and fail like any wrong detail. */
  const emailFor = (username: string) =>
    snapshot(rt.data()).coaches.find((c) => c.username === username && c.status !== "invited")?.email ??
    Object.entries(trainerStates).find(([, s]) => s.username === username)?.[0] ?? username;

  /** One demo account per account state. Each exists, with its owner-side record, once someone signs in to it. */
  function loadTrainerState(email: string, password: string) {
    const state = password === DEMO_PASSWORD ? Object.entries(trainerStates).find(([key]) => key === email)?.[1] : undefined;
    const known = snapshot(rt.data()).coaches;
    if (!state || rt.data().users.some((u) => u.email === email) || known.some((c) => c.email === email || c.username === state.username)) return;
    rt.write((d) => {
      const id = rt.newId() as UserId;
      const coaching = (d.coaching ??= snapshot(d));
      d.staff.push({ gymId: d.gym.id, userId: id, role: "trainer", isActive: true });
      d.users.push({ id, email, fullName: state.fullName, memberId: null, staffRoles: ["trainer"] });
      coaching.coaches.push({ id, email, ...state, usernameConfirmed: true, shiftStart: "07:00" as LocalTime, shiftEnd: "15:00" as LocalTime, capacity: 18, offersPt: true });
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
      const email = typed.includes("@") ? typed : emailFor(typed);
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
      if (portal === "trainer") loadTrainerState(email, password);
      const user = rt.data().users.find((u) => u.email === email);
      const credential = user?.credential;
      const valid = credential
        ? (await deriveCredential(password, credential.salt)).digest === credential.digest
        : password === (user?.onboarding === "password" ? firstVisit.temporary : demoPasswordFor(email));
      const usable = user && rt.sessionFor(rt.data(), { userId: user.id, gymId: rt.data().gym.id, signedInAt: now, lastActiveAt: now,
        ...(credential && { credentialVersion: credential.salt }) });
      // One generic error whether the email or the password was wrong (no account enumeration).
      if (!usable || !valid || usable.user.email !== email || usable.user.credential?.digest !== credential?.digest) {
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
      const a = rt.actor(rt.data().gym.id, true);
      const { password } = rt.parse(firstPasswordSchema, input);
      if (password === firstVisit.temporary || ["1234567890", "password123", "qwerty12345"].includes(password.toLowerCase())) {
        fail("VALIDATION", undefined, { password: "Choose a different, less common password." });
      }
      // Preserve fixture semantics. Staff-issued accounts replace the temporary verifier.
      const credential = a.user.credential;
      const replacement = credential && await deriveCredential(password, credential.salt);
      if (replacement && replacement.digest === credential?.digest) fail("VALIDATION", undefined, { password: "Choose a different password." });
      const current = rt.actor(rt.data().gym.id, true);
      if (current.user.id !== a.user.id || current.user.credential?.digest !== credential?.digest) fail("FORBIDDEN");
      rt.write((d) => {
        const user = d.users.find((u) => u.id === a.user.id);
        const member = d.members.find((m) => m.userId === a.user.id);
        if (user?.onboarding !== "password" || member?.status !== "active") fail("FORBIDDEN");
        if (replacement) {
          user.credential = { ...replacement, issuedAt: current.now, expiresAt: null };
          (user.accountEvents ??= []).push({ action: "replaced", actor: user.id, at: current.now });
        }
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
      const { token, password } = rt.parse(resetPasswordSchema, input);
      const outbox = readOutbox(rt.storage);
      const entry = outbox.find((e) => e.template === "password_reset" && e.payload.token === token);
      if (!entry || entry.payload.usedAt) fail("VALIDATION", { token: "invalid" }, { token: "This reset link is invalid or has already been used." });
      if (entry.payload.supersededAt) fail("VALIDATION", { token: "replaced" }, { token: "A newer reset link was sent. Use the link in the latest email." });
      const now = rt.clock().now();
      const expiresAt = new Date(Date.parse(entry.createdAt) + RESET_LINK_MS).toISOString();
      // Exactly 1 hour after it was sent, the link has expired.
      if (Date.parse(now) >= Date.parse(expiresAt)) fail("VALIDATION", { token: "expired", expiredAt: expiresAt }, { token: "This reset link has expired. Request a new one." });
      // Seeded accounts keep the shared demo password (C-53 D2). An account with its own password gets the new one;
      // a new salt also signs out its other sessions. A temporary password is replaced at first sign-in instead.
      const own = rt.data().users.find((u) => u.id === entry.payload.userId);
      if (own?.credential && !own.credential.revokedAt && own.onboarding !== "password") {
        const hash = await deriveCredential(password);
        rt.write((d) => {
          const user = d.users.find((u) => u.id === own.id);
          if (user?.credential?.digest !== own.credential!.digest) fail("FORBIDDEN");
          user.credential = { ...hash, issuedAt: now, expiresAt: null };
          (user.accountEvents ??= []).push({ action: "replaced", actor: user.id, at: now });
        });
      }
      writeOutbox(rt.storage, outbox.map((e) => (e.id === entry.id ? { ...e, payload: { ...e.payload, usedAt: now } } : e)));
    },

    async inspectInvite({ token }) {
      await rt.enter();
      const found = trainerInvite(rt.data().coaching, readOutbox(rt.storage), token, rt.clock().now());
      if (found.status !== "valid") return { status: found.status };
      const { fullName, email, username, invite } = found.coach;
      return { status: "valid", fullName, email, username, gym: rt.data().gym.name, expiresAt: invite!.expiresAt };
    },

    async acceptInvite(input) {
      await rt.enter();
      const { token, password } = rt.parse(acceptInviteSchema, input);
      const link = trainerInvite(rt.data().coaching, readOutbox(rt.storage), token, rt.clock().now());
      if (link.status !== "invalid") {
        const { email, username } = link.coach;
        if (["1234567890", "password123", "qwerty12345", email, username].includes(password.toLowerCase()))
          fail("VALIDATION", undefined, { password: "Choose a different, less common password." });
        const hash = await deriveCredential(password);
        const at = rt.clock().now();
        const id = link.coach.id;
        rt.write((d) => {
          // Checked again here, so of two open tabs only the first can use the link.
          const { status, ...rest } = trainerInvite(d.coaching, readOutbox(rt.storage), token, at);
          if (status !== "valid" || !("coach" in rest))
            fail("INVITE_EXPIRED", { alreadyAccepted: status === "used", replacedByNewerInvite: status === "replaced", revoked: status === "revoked" });
          const coach = rest.coach;
          if (d.users.some((u) => u.email === coach.email || u.id === coach.id)) fail("DUPLICATE_EMAIL");
          d.users.push({ id, email: coach.email, fullName: coach.fullName, memberId: null, staffRoles: ["trainer"], credential: { ...hash, issuedAt: at, expiresAt: null } });
          // On from here in every state: a blocked trainer can still sign in and see why.
          d.staff.push({ userId: id, role: "trainer", gymId: d.gym.id, isActive: true });
          coach.status = "setup_incomplete";
          coach.invite = null;
          d.coaching!.events.push({ actor: id, at, action: "Trainer invite accepted", record: coach.fullName, reason: "" });
        });
        return start(id, at);
      }
      const staffInvites = () => readOutbox(rt.storage).filter(e=>e.template==="staff_invite"&&e.gymId===rt.data().gym.id);
      const invite=staffInvites().find(e=>e.payload.token===token);
      if(invite){
        const { fullName,email }=rt.parse(deskInviteSchema,{fullName:invite.payload.fullName,email:invite.toEmail});
        const hash=await deriveCredential(password);
        const issuedAt=rt.clock().now();
        if(expiredInvite(invite.createdAt,issuedAt)||staffInvites().filter(e=>e.toEmail===email).at(-1)?.id!==invite.id)fail("INVITE_EXPIRED");
        const id=rt.newId() as UserId;
        rt.write(d=>{
          rt.sameGym(d,invite.gymId);
          if(d.users.some(u=>u.email===email))fail("INVITE_EXPIRED");
          d.users.push({id,fullName,email,memberId:null,staffRoles:["receptionist"],credential:{...hash,issuedAt,expiresAt:null}});
          d.staff.push({gymId:d.gym.id,userId:id,role:"receptionist",isActive:true});
        });
        return start(id,issuedAt);
      }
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
