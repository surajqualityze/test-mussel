"use client";

import type { useRouter } from "next/navigation";
import { isLoginPath, surfaceOf } from "./access";

/**
 * Replaces the current page with `to`. Moving into the admin from another surface is a full page
 * load: the admin layout's theme provider injects its no-flash script, which React won't run when
 * the provider mounts during a client-side navigation. Leaving a sign-in screen is a full load too:
 * the shell's gate must start from the saved session, and a soft move let it act on the sign-in
 * page's stale `?next=` (C-84). Within a surface it stays a soft navigation.
 */
export function replaceTo(router: ReturnType<typeof useRouter>, to: string): void {
  const entering = surfaceOf(to.split("?")[0]!);
  const here = window.location.pathname;
  if (isLoginPath(here) || (entering === "admin" && surfaceOf(here) !== "admin")) window.location.replace(to);
  else router.replace(to);
}
