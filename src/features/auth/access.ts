// Role routing for the app shells and the sign-in screens (AUTHENTICATION §3, §7a; ADMIN-DASHBOARD
// §2). Pure functions, so every persona × route case is unit-tested. In Phase 1A the result only
// shapes the UI: the demo session lives in the browser and protects nothing (C-36, C-37).

import type { PermissionKey } from "@/lib/permissions/keys";
import { canUsePortal } from "@/lib/auth/portals";
import type { Session } from "@/types/domain/identity";

export type Surface = "admin" | "app" | "trainer";

/** A shell route and the permission it needs (null: any staff member, or any member). */
export interface RouteRule {
  href: string;
  permission: PermissionKey | null;
}

export type Access =
  | { kind: "allow" }
  /** Redirect elsewhere (signed out, or the wrong surface for this user). */
  | { kind: "redirect"; to: string }
  /** Staff without the route's permission: the shell shows a 403 view (AC-ADM-02). */
  | { kind: "forbidden" }
  /** A member whose membership record is inactive: only the notice (AU-3, C-53 D7). */
  | { kind: "inactive" };

/** Owner and reception use the admin; a trainer-only account uses the Trainer Portal (C-84). */
const isStaff = (s: Session) => canUsePortal(s, "admin");
const isTrainer = (s: Session) => canUsePortal(s, "trainer");
/** An inactive member signs in with `memberId: null` but keeps a member status. */
const isInactiveMember = (s: Session) => s.memberId === null && s.memberStatus !== null;
const hasMemberSide = (s: Session) => s.memberId !== null || isInactiveMember(s);

/**
 * Where a user lands after sign-in. Owner → Overview; reception → Scanner, their primary tool
 * (the screen says "coming soon" until F7); trainers → the Trainer Portal; members → the app.
 * Staff win for a dual-role user.
 * shortcut: no dual-role chooser (AUTHENTICATION §3): no demo persona is both; add it with one.
 */
export function homeFor(session: Session): string {
  if (session.staffRoles.includes("owner")) return "/admin";
  if (isStaff(session)) return "/admin/scanner";
  if (isTrainer(session)) return "/trainer";
  return "/app";
}

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

export const surfaceOf = (path: string): Surface | null =>
  under(path, "/admin") ? "admin" : under(path, "/app") ? "app" : under(path, "/trainer") ? "trainer" : null;

/** Each surface's own sign-in screen (C-84): members at /login, trainers and staff in their area. */
export const loginHref = (surface: Surface): string => (surface === "admin" ? "/admin/login" : surface === "trainer" ? "/trainer/login" : "/login");
export const isLoginPath = (path: string) => path === "/login" || path === "/admin/login" || path === "/trainer/login";

/**
 * A `?next=` value that is safe to send the user to: a same-origin path inside the admin or member
 * app, never a scheme, a protocol-relative URL (`//evil`) or a backslash trick (`/\evil`).
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  // Control characters (tabs, newlines) are stripped by URL parsers and can turn `/` into `//`.
  if (/[\u0000-\u001f\u007f]/.test(next)) return null;
  let url: URL;
  try {
    url = new URL(next, "https://musclehub.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "https://musclehub.invalid" || !surfaceOf(url.pathname) || isLoginPath(url.pathname)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Where to go after signing in: `next` when it is safe and suits this user, else their home. */
export function landingAfterSignIn(session: Session, next: string | null | undefined): string {
  const target = safeNext(next);
  const surface = target && surfaceOf(target);
  if (target && ((surface === "admin" && isStaff(session)) || (surface === "trainer" && isTrainer(session)) || (surface === "app" && hasMemberSide(session)))) return target;
  return homeFor(session);
}

/** The sign-in screen for `next`'s surface, coming back to `next` afterwards. */
export const loginPath = (next: string) => `${loginHref(surfaceOf(next.split(/[?#]/)[0]!) ?? "app")}?next=${encodeURIComponent(next)}`;

/** The rule for a path: the longest matching `href` (so `/admin/scanner` beats `/admin`). */
export function ruleFor(path: string, rules: readonly RouteRule[]): RouteRule | null {
  let best: RouteRule | null = null;
  for (const r of rules) {
    const matches = path === r.href || path.startsWith(`${r.href}/`);
    if (matches && (!best || r.href.length > best.href.length)) best = r;
  }
  return best;
}

/**
 * Whether the signed-in user may see `path` in its shell. `path` is the pathname only; `search` is
 * kept for the sign-in redirect so the user comes back to the same view.
 */
export function accessFor(input: {
  surface: Surface;
  path: string;
  search?: string;
  session: Session | null;
  permissions: readonly PermissionKey[];
  rules: readonly RouteRule[];
}): Access {
  const { surface, path, session, permissions, rules } = input;
  if (!session) return { kind: "redirect", to: loginPath(`${path}${input.search ?? ""}`) };

  if (surface === "trainer") return isTrainer(session) ? { kind: "allow" } : { kind: "redirect", to: homeFor(session) };

  if (surface === "admin") {
    if (!isStaff(session)) return { kind: "redirect", to: homeFor(session) };
    const rule = ruleFor(path, rules);
    if (rule?.permission && !permissions.includes(rule.permission)) return { kind: "forbidden" };
    return { kind: "allow" };
  }

  if (!hasMemberSide(session)) return { kind: "redirect", to: homeFor(session) };
  if (session.onboarding && !["welcome", "skipped"].includes(session.onboarding) && path !== "/app") return { kind: "redirect", to: "/app" };
  if (isInactiveMember(session)) return path === "/app" ? { kind: "inactive" } : { kind: "redirect", to: "/app" };
  return { kind: "allow" };
}
