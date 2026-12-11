"use client";

import type { useRouter } from "next/navigation";
import { surfaceOf } from "./access";

/**
 * Replaces the current page with `to`. Moving into the admin from another surface is a full page
 * load: the admin layout's theme provider injects its no-flash script, which React won't run when
 * the provider mounts during a client-side navigation. Within a surface it stays a soft navigation.
 */
export function replaceTo(router: ReturnType<typeof useRouter>, to: string): void {
  const entering = surfaceOf(to.split("?")[0]!);
  if (entering === "admin" && surfaceOf(window.location.pathname) !== "admin") window.location.replace(to);
  else router.replace(to);
}
