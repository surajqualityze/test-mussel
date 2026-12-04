# Accessibility

Target: **WCAG 2.2 Level AA** across all three experiences [R-NFR-01].

## Semantics
- Landmarks on every page: `header`, `nav` (labelled when multiple), `main` (one), `footer`, `aside` where relevant.
- One `h1` per page; heading levels never skipped; visually styled text isn't a heading unless it is one.
- Buttons for actions, links for navigation. No clickable `div`s.
- Lists as `ul/ol`; tables as `table` with `th scope` and a `caption` (visually hidden where needed).
- Forms: every control has a visible `label`; groups use `fieldset/legend` (payment method segmented control is a radio group).
- Language `lang="en-IN"`.

## Keyboard and focus
- Everything operable by keyboard; logical tab order matches visual order.
- **Skip link** to main content on every surface.
- Visible focus: 2 px `--ring` + 2 px offset, ≥ 3:1 against adjacent colours, in all themes. Never `outline: none` without a replacement. `:focus-visible` for mouse users.
- Dialogs/drawers/sheets trap focus, close on Escape, return focus to the trigger; background `inert`.
- Focus not obscured (WCAG 2.4.11): sticky headers and the bottom nav get `scroll-padding-top/bottom` so focused elements aren't hidden behind them.
- Keyboard shortcuts (admin) are single-key only when focus is not in an input, and can be turned off (WCAG 2.1.4).

## Screen readers
- Live regions: scanner result (`assertive`), toasts (`polite`), sync status (`polite`), form-level errors summary on submit.
- Icon-only buttons have `aria-label`; decorative icons `aria-hidden`.
- Status pills include text, never colour alone.
- Charts: `role="img"` + summary label + table alternative.
- Split-text animations keep accessible text on the container.
- QR: `alt="Your membership QR code"` + visible member code text.
- Route changes announce the new page title (Next.js route announcer).

## Colour and contrast
- Text ≥ 4.5:1 (≥ 3:1 for ≥ 24 px or 18.66 px bold); UI component boundaries and focus ≥ 3:1. Verified token pairs in [COLOR-TOKENS](../03-design-system/COLOR-TOKENS.md).
- Lime is never used as text on white; lime-on-ink and ink-on-lime are fine.
- Text over photos always on a scrim; verified on the brightest image region.
- `prefers-contrast: more` increases borders and makes glass solid.
- `forced-colors: active`: use system colours, keep borders, charts switch to patterns.

## Touch and pointer
- Targets ≥ 44 px in the member app and scanner; ≥ 24 px everywhere (WCAG 2.5.8) with spacing.
- No gesture-only actions: drag-to-dismiss sheets also have a close button; swipe in carousels also has arrows (WCAG 2.5.1, 2.5.7).
- No hover-only information.

## Motion and time
- `prefers-reduced-motion` honoured ([ANIMATION-PRINCIPLES](../07-motion/ANIMATION-PRINCIPLES.md)).
- Auto-advancing or moving content (tip cards, marquee) can be paused and stops on focus/hover (WCAG 2.2.2).
- No time limits on forms; session expiry warns staff 2 minutes before forced re-auth with an option to stay signed in.

## Text and zoom
- rem-based sizes; works at 200% zoom and 400% reflow (320 CSS px) without horizontal scrolling (except data tables, which scroll within their container).
- Line height and spacing overrides (WCAG 1.4.12) don't break layouts.
- Inputs ≥ 16 px on touch devices.

## Forms and errors
- Inline errors with icon + text, linked via `aria-describedby`, `aria-invalid` synced with validation.
- On submit failure, focus moves to the first invalid field; an error summary lists issues for long forms.
- Redundant entry avoided (WCAG 3.3.7): data from leads pre-fills member forms; member details pre-fill payment forms.
- Accessible authentication (3.3.8): password managers supported (correct `autocomplete`), paste allowed, no cognitive tests; CAPTCHA (if enabled) must offer an accessible alternative.

## Testing
- Automated: `@axe-core/playwright` on every e2e page in each surface/theme; `eslint-plugin-jsx-a11y`.
- **Known axe-core limitation (4.14), fixed elements:** axe puts every `position: fixed` element on one grid anchored to `<html>` and reads its background from whatever sits at the centre of the whole document, not what is behind it. On a long page the site header is then judged against an unrelated section (pass/fail by luck). Workaround, no rule relaxed and nothing excluded: tests re-anchor the header as `position: absolute` at the current scroll offset for the scan (same pixels, same backdrop), then restore it (`tests/e2e/axe.ts` `anchorFixedHeader`). The whole page is scanned with every WCAG A/AA rule, with reduced motion so every section's text is measured.
- **Text over photos:** axe cannot judge contrast over a background image (“needs review”), so the transparent hero header is measured by pixels: header hidden, backdrop screenshot, WCAG 2.x contrast of each text item against every backdrop pixel in its box (worst pixel counts; 4.5:1, or 3:1 for large text) (`headerBackdropContrast`). Header contrast is also scanned in the light-glass and dark-glass states (zones band, community frame, footer).
- Manual per release: keyboard-only pass of journeys J-2, J-3, J-6; VoiceOver (iOS Safari PWA) and TalkBack (Android Chrome) on the member app; NVDA + Firefox on admin scanner and payments.
- Zoom 200%/400% checks on Home, `/app`, `/admin/members`.
