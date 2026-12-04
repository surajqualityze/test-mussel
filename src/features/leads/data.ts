// The leads feature's data layer (FRONTEND-DATA-STRATEGY §3). Today it holds the one command the
// public website may use: `submitWebsiteEnquiry()` for the enquiry and free-trial forms (C-57 E7).
// The admin leads pipeline joins it in a later milestone.
//
// Website boundary (C-57): this file is the only `@/features/*` module website code may import
// (eslint.config.mjs), and it must never import the mock runtime statically. The demo leads
// service is loaded with `import()` only when a visitor submits, so it stays out of every public
// page's initial JavaScript; tests/unit/website-boundary.test.ts checks this.
//
// Phase 1A (C-34): the enquiry is saved as demo data in the visitor's own browser and is NOT sent
// to the gym. The form shows `DEMO_ENQUIRY_NOTICE` on success, never a production promise.

import type { z } from "zod";
import { toActionResult, type ActionResult } from "@/lib/result";
import type { LeadSubmission, leadSubmissionSchema } from "@/services/contracts/leads";

/** The success message every website form shows in Phase 1A (FRONTEND-DATA-STRATEGY §6). */
export const DEMO_ENQUIRY_NOTICE = "Demo only: this enquiry was saved in your browser and was not sent to the gym.";

/** What the enquiry and free-trial forms send: the `submit_lead` contract's input. */
export type WebsiteEnquiryInput = z.input<typeof leadSubmissionSchema>;

export interface WebsiteEnquirySent {
  /** Always `DEMO_ENQUIRY_NOTICE` in Phase 1A: show it as the success message. */
  notice: typeof DEMO_ENQUIRY_NOTICE;
}

/**
 * Submits a website enquiry or free-trial request. Validation, consent (LD-2), the honeypot and
 * repeat enquiries from the same phone within 7 days (LD-1) are all the leads service's rules;
 * nothing here repeats them. A filled honeypot gets the normal success and stores nothing.
 *
 * Never throws: a validation failure comes back with `fieldErrors` keyed by field, and a failed
 * load of the demo code (offline) comes back as UNAVAILABLE.
 */
export async function submitWebsiteEnquiry(input: WebsiteEnquiryInput): Promise<ActionResult<WebsiteEnquirySent>> {
  return toActionResult(async () => {
    const { getWebsiteMock } = await import("@/services/mock/website");
    // The service parses the raw input itself (the same Zod schema); the cast only names its type.
    await getWebsiteMock().leads.submit(input as LeadSubmission);
    return { notice: DEMO_ENQUIRY_NOTICE };
  }, "mock");
}
