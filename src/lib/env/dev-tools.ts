// Where the demo dev tools (`/admin/_dev`) may be served (decision C-57 E1, DEPLOYMENT.md).
//
// - Production deployments: never. The pages return not-found. Production builds are blocked
//   anyway while the data source is mock (data-source.ts); this is the second guard.
// - Vercel previews: only once Deployment Protection for previews has been confirmed in the
//   Vercel project settings. Preview privacy is not assumed (C-57 clarification). On 2026-12-04
//   no Vercel project was linked to this repository, so it is unverified and the tools stay off.
// - Local (`pnpm dev`, `pnpm demo start`, e2e) and `vercel dev`: available.

import { isProductionDeployment } from "./data-source";

type Env = Record<string, string | undefined>;

/**
 * Set to true only in a reviewed change after Deployment Protection for preview deployments has
 * been confirmed in the Vercel project settings, recording who checked and when in DEPLOYMENT.md.
 * A code constant, not an environment variable, so it can't be switched on by accident.
 */
export const PREVIEW_PROTECTION_VERIFIED = false;

export type DevToolsAccess = "available" | "production" | "preview-unverified";

export function devToolsAccess(env: Env = process.env, previewProtectionVerified: boolean = PREVIEW_PROTECTION_VERIFIED): DevToolsAccess {
  if (isProductionDeployment(env)) return "production";
  // Any other deployment on Vercel (preview, a custom environment, or VERCEL set without
  // VERCEL_ENV) is treated as a preview; only `vercel dev` on a laptop counts as local.
  const onVercel = env.VERCEL_ENV !== undefined || env.VERCEL === "1";
  if (onVercel && env.VERCEL_ENV !== "development" && !previewProtectionVerified) return "preview-unverified";
  return "available";
}

/** True where the dev tools may be served; their pages call `notFound()` otherwise. */
export const devToolsEnabled = (env: Env = process.env): boolean => devToolsAccess(env) === "available";
