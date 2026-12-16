// Which sign-in screen each account uses (C-84). Kept apart from auth.ts so the app shells can use
// it without loading zod with the page (C-63), and apart from the contracts, which hold no logic.

import type { Session } from "@/types/domain/identity";
import type { Portal } from "@/types/enums";

type Roles = Pick<Session, "staffRoles" | "memberId" | "memberStatus">;

/** Which sign-in screen an account may use. Owner and reception use the admin; an inactive member still signs in to see the notice (AU-3). */
export function canUsePortal(session: Roles, portal: Portal): boolean {
  if (portal === "admin") return session.staffRoles.some((r) => r === "owner" || r === "receptionist");
  if (portal === "trainer") return session.staffRoles.includes("trainer");
  return session.memberId !== null || session.memberStatus !== null;
}

/** What kind of account it is, for the "wrong sign-in screen" message. */
export function accountKind(session: Roles): Portal {
  for (const p of ["admin", "trainer", "member"] as const) if (canUsePortal(session, p)) return p;
  return "member";
}
