# Accessibility pass

Scope: keyboard operability, screen-reader semantics, live-region discipline,
zoom/reflow, forced-colors, and reduced motion — verified by axe (every route,
both themes), Playwright keyboard/reflow specs, unit tests, and code review.
Automated checks live in `apps/web/e2e/a11y.spec.ts`, `keyboard.spec.ts`, and
`reflow.spec.ts`; they run in CI.

## What was verified

- **Skip link.** First tab stop on every page is "Skip to content", which moves
  focus to `<main id="main">` (`tabIndex={-1}`). Covered by
  `keyboard.spec.ts`.
- **Route changes.** `document.title` updates per route and, after client-side
  navigation only, focus moves to the page `<h1>` (with a few `requestAnimationFrame`
  retries so lazy chunks can mount first). Initial page load deliberately does
  not steal focus — that would break the skip link. Scroll resets to top.
- **Live regions.** The connection badge uses `role="status"`/`aria-live="polite"`
  and announces Connecting/Live/Reconnecting/Offline transitions. The overview
  anomaly banner uses `role="alert"` when any open anomaly is critical and
  `role="status"` otherwise. The scenario countdown is plain text — it ticks
  every second and must never be a live region; a unit test asserts no
  `aria-live`/`role="status"`/`role="alert"` ancestor.
- **Virtualized tables.** Both tables expose `role="table"`, `role="row"`,
  `role="cell"`, `role="columnheader"`, `aria-rowcount`, `aria-rowindex`, and
  `aria-sort` on sortable headers (see ADR 0007). Sort state is announced via
  `aria-sort` and also lives in the URL.
- **Charts.** `MiniChart` is `role="img"` with an `aria-label`, and every chart
  has a "View as table" toggle (`aria-pressed`) that swaps the SVG for a real
  `<table>` — the data-table fallback for screen readers.
- **Zoom/reflow.** At 320 CSS px (≈400% zoom on 1280px) no route scrolls
  horizontally; inner table regions scroll themselves. Fixed two real bugs found
  by this check: grid blowout (`min-width: 0` on grid children) and the
  guardrail-reason rows overflowing at narrow widths.
- **Forced colors.** Badges get a `CanvasText` border under
  `forced-colors: active` so status is not carried by color alone.
- **Reduced motion.** A blanket `prefers-reduced-motion` rule clamps animation
  and transition durations; live-row flash is explicitly disabled.

## Issues found and fixed in this pass

1. `FilterBar` "Clear" re-added `minLatencyMs` because the debounced input still
   held the old value (unit test caught it; fixed with a sync-skip flag).
2. No route announcements at all — SPA navigations were silent to screen
   readers. Added titles + focus management.
3. Anomaly banner always used `role="status"`; critical anomalies now use
   `role="alert"`.
4. Grid blowout at 320px on `/` and `/quality` (KPI/chart grids and
   `.reason-row`) — horizontal page scroll, now fixed.
5. Badge text contrast was already fixed earlier (axe serious violation on
   trace detail).

## Honest gaps

- The pass above is automated plus code review. A hands-on NVDA walkthrough
  (browse-mode table navigation through `aria-rowindex`, announcement of
  `aria-sort` changes, live-region chatter during streaming) is still worth
  doing manually before interviews — automated tools cannot fully judge
  announcement quality.
- `aria-rowindex` values reflect the _filtered_ row order; screen-reader users
  navigating a virtualized grid may land on unrendered indices — the "Load
  more" button remains as the non-virtualized fallback.
- Chart "View as table" toggles are per-chart; there is no global data export.
