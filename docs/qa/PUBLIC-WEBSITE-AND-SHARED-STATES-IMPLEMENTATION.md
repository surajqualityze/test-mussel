# Public website and shared states: implementation status

Updated 24 December 2026 · branch `website-shared-states` (from `main` at `2c24bc0`) · Figma file `zTX6ZmzmEANsNFMHAuZK7o`

This replaces the rows for these four sections in the [complete implementation audit](MUSCLEHUB-COMPLETE-IMPLEMENTATION-AUDIT.md), which describes the site before this work. Decisions: C-108 in the [decisions log](../../.design-system/01-product/DECISIONS-LOG.md).

**The website isn’t finished.** All 46 frames are built, but only 8 are complete. The rest wait for a backend, the gym’s details, written guides, legal text or offline page loading.

## Status

| Section | Frames | COMPLETE | PARTIAL | CONTENT BLOCKED | BACKEND BLOCKED |
|---|---|---|---|---|---|
| Web · 01 Informational | 8 | 2 | 0 | 2 | 4 |
| Web · 02 Support | 12 | 2 | 0 | 2 | 8 |
| Web · 03 Legal & policy | 12 | 0 | 0 | 12 | 0 |
| SHARED SYSTEM STATES | 14 | 4 | 2 | 0 | 8 |
| Total | 46 | 8 | 2 | 16 | 20 |

No frame is NOT IMPLEMENTED, VISUAL MISMATCH, DESIGN BLOCKED or NOT TESTED.

- **COMPLETE:** looks and works as designed.
- **PARTIAL:** built, with one designed behaviour missing.
- **CONTENT BLOCKED:** built as designed, but it holds placeholders or lacks text that the gym or counsel must supply before launch.
- **BACKEND BLOCKED:** the screen and its actions are built, but they need a service to do their real job.

## Needs a design

| Address | Today | Needed from Figma |
|---|---|---|
| `/plans` | 404. Links go to the plans on the home page (`/#plans`) | An approved desktop and mobile frame of the Plans page: comparison, what’s included, questions and enquiry |
| `/free-trial` | 404. Links go to `/contact?topic=free-trial` | An approved desktop and mobile frame of the trial request form and its result |

## Frames

Each frame was compared with its Figma render at 1440 or 390 px wide. Test files are in `tests/e2e/`.

### Web · 01 Informational

| Frame | Size | Node | Route | Files | Interactions | Status | Compared with Figma | Tests | Differences and blockers |
|---|---|---|---|---|---|---|---|---|---|
| About MuscleHub | Desktop | 203:8668 | `/about` | `src/app/(site)/about/page.tsx`, `src/app/(site)/_components/InfoPage.tsx` | Contact us, View plans | COMPLETE | Matches | `site-info.spec.ts` | Mobile: 20 px between the last heading and its buttons, which touch in Figma |
| About MuscleHub | Mobile | 203:9076 | `/about` | `src/app/(site)/about/page.tsx`, `src/app/(site)/_components/InfoPage.tsx` | Contact us, View plans | COMPLETE | Matches | `site-info.spec.ts` | Mobile: 20 px between the last heading and its buttons, which touch in Figma |
| Contact Us | Desktop | 203:8790 | `/contact` | `src/app/(site)/contact/ContactScreen.tsx`, `src/app/(site)/_components/FormParts.tsx`, `src/app/(site)/_components/useDemoForm.ts` | Field checks, first error focused, subject from the link | BACKEND BLOCKED | Matches, plus the demo note | `site-info.spec.ts` | Needs a place to send messages. Email, phone, address and hours are placeholders |
| Contact Us | Mobile | 203:9188 | `/contact` | `src/app/(site)/contact/ContactScreen.tsx`, `src/app/(site)/_components/FormParts.tsx`, `src/app/(site)/_components/useDemoForm.ts` | Field checks, first error focused, subject from the link | BACKEND BLOCKED | Matches, plus the demo note | `site-info.spec.ts` | Needs a place to send messages. Email, phone, address and hours are placeholders |
| Contact Us · Message sent | Desktop | 203:8922 | /contact (after sending) | `src/app/(site)/_components/FormParts.tsx` (SentCard) | Back to home, Send another message | BACKEND BLOCKED | Layout matches; wording and icon differ on purpose | `site-info.spec.ts` | Says “Your message wasn’t sent” until sending works. Then restore Figma’s “Message sent”, tick and reply line |
| Contact Us · Message sent | Mobile | 203:9310 | /contact (after sending) | `src/app/(site)/_components/FormParts.tsx` (SentCard) | Back to home, Send another message | BACKEND BLOCKED | Layout matches; wording and icon differ on purpose | `site-info.spec.ts` | Says “Your message wasn’t sent” until sending works. Then restore Figma’s “Message sent”, tick and reply line |
| Safety Guidelines | Desktop | 203:8960 | `/safety` | `src/app/(site)/safety/page.tsx` | None | CONTENT BLOCKED | Matches | `site-info.spec.ts` | The gym must supply its emergency procedure, first-aid kit and defibrillator locations |
| Safety Guidelines | Mobile | 203:9338 | `/safety` | `src/app/(site)/safety/page.tsx` | None | CONTENT BLOCKED | Matches | `site-info.spec.ts` | The gym must supply its emergency procedure, first-aid kit and defibrillator locations |

### Web · 02 Support

| Frame | Size | Node | Route | Files | Interactions | Status | Compared with Figma | Tests | Differences and blockers |
|---|---|---|---|---|---|---|---|---|---|
| Help Center | Desktop | 205:9204 | `/help` | `src/app/(site)/help/page.tsx`, `src/app/(site)/_components/HelpSearch.tsx` | Search, no results, clear, topic links | CONTENT BLOCKED | Matches except two cards | `site-info.spec.ts` | No help articles are designed or written. Six topics open the page that answers them; Front desk & scanner and Gym admin say “Guide not published yet”. Mobile: the last panel’s text wraps instead of overflowing |
| Help Center | Mobile | 205:9793 | `/help` | `src/app/(site)/help/page.tsx`, `src/app/(site)/_components/HelpSearch.tsx` | Search, no results, clear, topic links | CONTENT BLOCKED | Matches except two cards | `site-info.spec.ts` | No help articles are designed or written. Six topics open the page that answers them; Front desk & scanner and Gym admin say “Guide not published yet”. Mobile: the last panel’s text wraps instead of overflowing |
| FAQs | Desktop | 205:9340 | `/faqs` | `src/app/(site)/faqs/page.tsx`, `src/app/(site)/_components/OpenFromHash.tsx` | Open and close, links to one question | COMPLETE | Matches | `site-info.spec.ts` | Answer 1 follows C-86 (temporary password). Figma’s grey note with the collapsed answers became the answers |
| FAQs | Mobile | 205:9919 | `/faqs` | `src/app/(site)/faqs/page.tsx`, `src/app/(site)/_components/OpenFromHash.tsx` | Open and close, links to one question | COMPLETE | Matches | `site-info.spec.ts` | Answer 1 follows C-86 (temporary password). Figma’s grey note with the collapsed answers became the answers |
| Report a Problem | Desktop | 205:9472 | `/report` | `src/app/(site)/report/ReportScreen.tsx` | Field checks, PNG or JPG only, file name shown | BACKEND BLOCKED | Matches, plus the demo note | `site-info.spec.ts` | Needs a place to send reports, and the maximum file size |
| Report a Problem | Mobile | 205:10041 | `/report` | `src/app/(site)/report/ReportScreen.tsx` | Field checks, PNG or JPG only, file name shown | BACKEND BLOCKED | Matches, plus the demo note | `site-info.spec.ts` | Needs a place to send reports, and the maximum file size |
| Report a Problem · Received | Desktop | 205:9593 | /report (after sending) | `src/app/(site)/_components/FormParts.tsx` (SentCard) | Back to Help Center, Report another problem | BACKEND BLOCKED | Layout matches; wording and icon differ on purpose | `site-info.spec.ts` | Says “Your report wasn’t sent”. Figma’s “Report received” and reference need a backend |
| Report a Problem · Received | Mobile | 205:10152 | /report (after sending) | `src/app/(site)/_components/FormParts.tsx` (SentCard) | Back to Help Center, Report another problem | BACKEND BLOCKED | Layout matches; wording and icon differ on purpose | `site-info.spec.ts` | Says “Your report wasn’t sent”. Figma’s “Report received” and reference need a backend |
| Feedback | Desktop | 205:9631 | `/feedback` | `src/app/(site)/feedback/FeedbackScreen.tsx` | Rating by mouse or keyboard, field checks | BACKEND BLOCKED | Matches, plus the demo note | `site-info.spec.ts` | Needs a place to send feedback. No rating is chosen in advance (Figma shows 4 chosen) |
| Feedback | Mobile | 205:10180 | `/feedback` | `src/app/(site)/feedback/FeedbackScreen.tsx` | Rating by mouse or keyboard, field checks | BACKEND BLOCKED | Matches, plus the demo note | `site-info.spec.ts` | Needs a place to send feedback. No rating is chosen in advance (Figma shows 4 chosen) |
| Feedback · Thank you | Desktop | 205:9755 | /feedback (after sending) | `src/app/(site)/_components/FormParts.tsx` (SentCard) | Back to home, Visit Help Center | BACKEND BLOCKED | Layout matches; wording and icon differ on purpose | `site-info.spec.ts` | Says “Your feedback wasn’t sent”. Figma’s “Thanks for the feedback” needs a backend |
| Feedback · Thank you | Mobile | 205:10294 | /feedback (after sending) | `src/app/(site)/_components/FormParts.tsx` (SentCard) | Back to home, Visit Help Center | BACKEND BLOCKED | Layout matches; wording and icon differ on purpose | `site-info.spec.ts` | Says “Your feedback wasn’t sent”. Figma’s “Thanks for the feedback” needs a backend |

### Web · 03 Legal & policy

| Frame | Size | Node | Route | Files | Interactions | Status | Compared with Figma | Tests | Differences and blockers |
|---|---|---|---|---|---|---|---|---|---|
| Privacy Policy | Desktop | 201:7756 | `/privacy` | `src/app/(site)/privacy/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Privacy Policy | Mobile | 201:7912 | `/privacy` | `src/app/(site)/privacy/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Terms & Conditions | Desktop | 201:8048 | `/terms` | `src/app/(site)/terms/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details. Still says members join by invitation (see C-86) |
| Terms & Conditions | Mobile | 201:8190 | `/terms` | `src/app/(site)/terms/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details. Still says members join by invitation (see C-86) |
| Cookie Policy | Desktop | 201:8312 | `/cookies` | `src/app/(site)/cookies/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Cookie Policy | Mobile | 201:8443 | `/cookies` | `src/app/(site)/cookies/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Membership Policy | Desktop | 202:8212 | `/membership-policy` | `src/app/(site)/membership-policy/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details. Still says members join by invitation (see C-86) |
| Membership Policy | Mobile | 202:8347 | `/membership-policy` | `src/app/(site)/membership-policy/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details. Still says members join by invitation (see C-86) |
| Cancellation & Refund Policy | Desktop | 202:8464 | `/refund-policy` | `src/app/(site)/refund-policy/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Cancellation & Refund Policy | Mobile | 202:8594 | `/refund-policy` | `src/app/(site)/refund-policy/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Acceptable Use Policy | Desktop | 202:8707 | `/acceptable-use` | `src/app/(site)/acceptable-use/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |
| Acceptable Use Policy | Mobile | 202:8847 | `/acceptable-use` | `src/app/(site)/acceptable-use/page.tsx`, `src/app/(site)/_components/LegalPage.tsx`, `src/app/(site)/_components/LegalToc.tsx`, `src/content/site/legal.ts` | Contents list, current section marked; collapsible on phones | CONTENT BLOCKED | Matches | `site-info.spec.ts` | Draft copy as in Figma. Counsel must supply the final text, dates and company details |

### SHARED SYSTEM STATES

| Frame | Size | Node | Route | Files | Interactions | Status | Compared with Figma | Tests | Differences and blockers |
|---|---|---|---|---|---|---|---|---|---|
| 401 · Sign in required | Desktop | 192:7147 | `/errors/401` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Sign in (returns to a safe `?next=`), Go home, Reset your password | BACKEND BLOCKED | Matches | `site-states.spec.ts` | Nothing sends visitors here yet: public pages need no sign-in, and the apps redirect to sign-in themselves |
| 401 · Sign in required | Mobile | 192:7184 | `/errors/401` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Sign in (returns to a safe `?next=`), Go home, Reset your password | BACKEND BLOCKED | Matches | `site-states.spec.ts` | Nothing sends visitors here yet: public pages need no sign-in, and the apps redirect to sign-in themselves |
| 403 · Access restricted | Desktop | 192:7221 | `/errors/403` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Return to dashboard, Contact administrator, Switch account (signs out first) | BACKEND BLOCKED | Matches | `site-states.spec.ts` | Nothing sends visitors here yet: the apps show their own no-access states |
| 403 · Access restricted | Mobile | 192:7255 | `/errors/403` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Return to dashboard, Contact administrator, Switch account (signs out first) | BACKEND BLOCKED | Matches | `site-states.spec.ts` | Nothing sends visitors here yet: the apps show their own no-access states |
| 404 · Page not found | Desktop | 192:7289 | Any unknown address | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/not-found.tsx` | Go home, Go back, Contact us | COMPLETE | Matches | `site-states.spec.ts` | None |
| 404 · Page not found | Mobile | 192:7323 | Any unknown address | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/not-found.tsx` | Go home, Go back, Contact us | COMPLETE | Matches | `site-states.spec.ts` | None |
| 500 · Server error | Desktop | 192:7357 | Any route that fails; /errors/500 | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(site)/_components/system/ServerError.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx` | Try again, Return home, Report a problem | COMPLETE | Matches | `site-states.spec.ts`, manual check of a real failure | The reference shows only when Next.js supplies one. `global-error.tsx` was built and type-checked but not triggered. Danger label one step darker for contrast |
| 500 · Server error | Mobile | 192:7394 | Any route that fails; /errors/500 | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(site)/_components/system/ServerError.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx` | Try again, Return home, Report a problem | COMPLETE | Matches | `site-states.spec.ts`, manual check of a real failure | The reference shows only when Next.js supplies one. `global-error.tsx` was built and type-checked but not triggered. Danger label one step darker for contrast |
| 503 · Temporarily unavailable | Desktop | 192:7431 | `/errors/503` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Retry, Contact the front desk | BACKEND BLOCKED | Matches | `site-states.spec.ts` | The host or backend must send visitors here and publish the maintenance details |
| 503 · Temporarily unavailable | Mobile | 192:7466 | `/errors/503` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Retry, Contact the front desk | BACKEND BLOCKED | Matches | `site-states.spec.ts` | The host or backend must send visitors here and publish the maintenance details |
| Offline | Desktop | 192:7501 | Any website link while offline; /errors/offline | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(site)/_components/system/Offline.tsx` | Retry, Go home, continues by itself, form kept | PARTIAL | Matches | `site-states.spec.ts` | Opening or reloading a page while offline shows the browser’s own page. That needs a service worker. Danger label one step darker for contrast |
| Offline | Mobile | 192:7538 | Any website link while offline; /errors/offline | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(site)/_components/system/Offline.tsx` | Retry, Go home, continues by itself, form kept | PARTIAL | Matches | `site-states.spec.ts` | Opening or reloading a page while offline shows the browser’s own page. That needs a service worker. Danger label one step darker for contrast |
| Session expired | Desktop | 192:7575 | `/errors/session-expired` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Sign in again (returns to a safe `?next=`), Go home, different account | BACKEND BLOCKED | Matches | `site-states.spec.ts` | Sessions don’t expire in the demo, so nothing sends visitors here yet |
| Session expired | Mobile | 192:7612 | `/errors/session-expired` | `src/app/(site)/_components/system/SystemState.tsx`, `src/app/(status)/errors/[state]/page.tsx` | Sign in again (returns to a safe `?next=`), Go home, different account | BACKEND BLOCKED | Matches | `site-states.spec.ts` | Sessions don’t expire in the demo, so nothing sends visitors here yet |

Shared parts: header 191:7165 (`SiteHeader.tsx`, `MobileMenu.tsx`), footer 191:7318 (`SiteFooter.tsx`, `FooterBar.tsx`), button 190:7189 (`SiteButton.tsx`), field 190:7206 (`FormParts.tsx`). The notes 212:10078 and 205:9471 and the gallery 193:7490 are design references, not screens.

## Differences on every page

- Placeholder text and small captions are darker than in Figma (`#a1a1a6` has a contrast of 2.57:1; 4.5:1 is required).
- Form text is 16 px on phones instead of 15 px, so iOS doesn’t zoom in.
- Chosen options in lists use the normal text colour; Figma shows them as placeholders.
- The header marks the current page. Figma draws no current state.
- Browser text rounding makes long pages up to about 20 px taller or shorter than Figma.
- Figma has no tablet frames for these pages. Between 768 and 1023 px they use the design system’s rules.

## Demo forms

Contact, report and feedback aren’t connected (C-31). `useDemoForm.ts` checks the fields in the browser. Nothing is sent, saved in the browser or put in the address. `submitWebsiteEnquiry()` stays unused, because it would save names and phone numbers in browser storage.

## Evidence

Figma is on the left and the built page on the right in each pair.

- [Informational pages](website-shared-states/informational.jpg)
- [Support pages](website-shared-states/support.jpg)
- [Legal pages](website-shared-states/legal.jpg)
- [System states, desktop](website-shared-states/states-desktop.jpg)
- [System states, mobile](website-shared-states/states-mobile.jpg)

## Checks

| Check | Result |
|---|---|
| Install with the frozen lockfile, repository check | Pass |
| TypeScript, ESLint | Pass, no warnings |
| Unit tests | 1,098 passed |
| Browser tests, desktop and Pixel 7 | 542 passed, 36 skipped, 0 failed (second full run). The first run had 3 failures, all in two new tests that waited for a signal Chromium doesn’t give on a repeat visit; the tests were corrected without longer timeouts or fewer checks. After the last small change (a heading on `/facilities`), the website tests were run again: 268 passed, 30 skipped, 0 failed |
| Skipped browser tests | 36 in the full run: 21 new ones made for the other screen size (20 width checks that set their own width, 1 phone menu), and 15 that were already skipped. Six more width checks were added afterwards |
| Widths 320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920 | All new pages, all states and six older pages: no sideways scrolling, cut-off text or controls under 24 px high. This found and fixed one older fault: a heading on `/facilities` was too wide between 768 and 800 px |
| Accessibility (axe) | No violations on the 13 pages and 7 states. Heading order, focus, keyboard use and error messages are tested. No screen reader was used |
| Links | Every internal link on the pages checked opens, and links to a section land on it |
| Plain build and plain start | Both refuse demo data, as intended (C-107) |
| Demo build and demo start | Pass. New pages answer 200; unknown addresses, `/plans` and `/free-trial` answer 404 |
| Real 500 screen | Checked once with a temporary failing page, since removed: the state, reference, Try again and Return home work |
| Browsers | Chromium only. Safari, Firefox and real phones weren’t checked |
