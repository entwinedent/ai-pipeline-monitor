# 0007: Virtualize tables with TanStack Virtual and keep table semantics in ARIA

## Status

Accepted

## Context

The Traces page loads every page of history on demand and the Live Feed accumulates up to 200 rows while streaming. Before virtualization, loading all ~4,100 traces produced ~45k DOM nodes and the Live Feed's prepend-everything rendering produced measurable layout shift (CLS 0.037–0.137 across Lighthouse runs) even after the 250 ms render batching from ADR 0004.

## Decision

Both tables use `@tanstack/react-virtual` with a scroll container and only render the visible window plus overscan:

- **Traces** keeps its real scroll container (`max-height: 70vh`) and virtualizes row position inside it. Scrolling near the bottom auto-fetches the next page; the "Load more" button stays visible as the keyboard-accessible path.
- **Live Feed** uses absolutely positioned rows inside the fixed-height scroller. When new traces prepend, the scroll offset is shifted by the inserted height if the user has scrolled down (position preserved) and arrivals accumulate in a "N new — jump to latest" pill instead of yanking the viewport. At the top, new rows appear immediately.

For accessibility the tables are div-based grids with explicit semantics rather than native `<table>` markup: `role="table"`/`row`/`cell`/`columnheader`, `aria-rowcount`, `aria-rowindex`, sticky headers, and `aria-sort` on sortable headers. Rows are `memo`ized with primitive props so flushes only re-render rows whose data or position changed.

## Why

Measured results: Traces DOM nodes dropped 45,195 → 348 (-99%), rendered rows 4,100 → ~23, JS heap 81 MB → 17 MB. Live Feed DOM nodes 1,860 → 250 after a 5-minute soak. CLS on `/live` fell to 0.0002 because absolutely positioned rows cannot reflow siblings. Explicit ARIA roles were chosen over native `<table>` because absolute positioning is incompatible with table layout algorithms, and the role attributes give screen readers the same row/column structure.

## Tradeoff

Div-based tables lose some native table behaviors (find-in-page still works, but column resizing and native header semantics are manual). `measureElement` costs a ResizeObserver per rendered row. Scroll-position preservation assumes roughly uniform row heights; a future variable-height row type would need per-item measurement, which the virtualizer already supports via `measureElement`.
