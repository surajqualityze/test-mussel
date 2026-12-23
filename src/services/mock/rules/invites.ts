// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
import type { InviteStatus } from "@/services/contracts/auth";
import type { Coach, Coaching } from "@/services/contracts/coaching";
import type { OutboxEntry } from "@/types/domain/communications";
import type { IsoInstant } from "@/types/primitives";

/** Receptionist and member links last 7 days (A-18); a trainer's first-access link lasts 24 hours. */
export const TRAINER_INVITE_MS = 24 * 60 * 60 * 1000;

export const expiredInvite = (sent: IsoInstant, now: IsoInstant) => Date.parse(now) - Date.parse(sent) >= 7 * 86400000;

/** The one place that judges a trainer's link: for its page, for accepting it and for the dev outbox. */
export function trainerInvite(
  coaching: Coaching | undefined,
  outbox: readonly OutboxEntry[],
  token: string,
  now: IsoInstant,
): { status: "invalid" } | { status: InviteStatus; coach: Coach; entry: OutboxEntry } {
  const entry = outbox.find((e) => e.template === "trainer_invite" && e.payload.token === token);
  const coach = coaching?.coaches.find((c) => c.id === entry?.payload.coachId);
  if (!entry || !coach) return { status: "invalid" };
  const status =
    coach.status !== "invited" ? "used"
    : !coach.invite ? "revoked"
    : coach.invite.id !== entry.id ? "replaced"
    : now >= coach.invite.expiresAt ? "expired"
    : "valid";
  return { status, coach, entry };
}
