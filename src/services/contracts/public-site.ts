// PublicSiteService: what the public website reads (API-ARCHITECTURE §1 Public).
//
// SERVER-SAFE, NOT DEMO STATE. Implementations of this contract run in Server Components at
// build/ISR time and must be deterministic: in Phase 1A they read fixed fixtures
// (src/services/fixtures), in Phase 1B the `public_plans` RPC. They never touch `localStorage`,
// so the homepage Plans section stays server-rendered with no client JavaScript and no hydration
// mismatch. Plan edits made in the browser demo (PlansService) are therefore never shown on the
// public site (FRONTEND-DATA-STRATEGY §2).

import type { PublicGymProfile } from "@/types/domain/gym";
import type { PublicPlan } from "@/types/domain/memberships";

export interface PublicSiteService {
  /** Public, active plans in display order. */
  publicPlans(gymSlug: string): Promise<PublicPlan[]>;
  gymProfile(gymSlug: string): Promise<PublicGymProfile>;
}
