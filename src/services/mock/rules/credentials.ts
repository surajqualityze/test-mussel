// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Browser-only demo credentials. Public fixture accounts retain their existing sign-in path.
import type { UserRecord } from "../store/records";
import type { AccountState } from "@/services/contracts/members";

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export async function deriveCredential(password: string, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: 600000, hash: "SHA-256" },
    key,
    256,
  );
  return { salt, digest: hex(new Uint8Array(bits)) };
}

export function accountState(user: UserRecord | undefined, now: string): AccountState {
  if (!user) return { state: "none" };
  const credential = user.credential;
  if (credential?.revokedAt) return { state: "revoked" };
  if (credential?.expiresAt)
    return { state: credential.expiresAt <= now ? "expired" : "issued", expiresAt: credential.expiresAt };
  if (credential) return { state: "replaced", setAt: credential.issuedAt };
  return { state: user.onboarding === "password" ? "issued" : "replaced" };
}
