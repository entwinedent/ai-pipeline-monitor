# Runbook: adding a page

1. Create `apps/web/src/features/<name>/` with `components/`, `hooks/`, `utils/`, and an `index.ts` barrel — features own their folder, not global type directories.
2. Add a lazy loader entry in `apps/web/src/app/router/routeChunks.ts` so the route gets its own chunk and participates in idle/hover prefetch. Do **not** eagerly import all routes at startup — that regressed LCP before (see `docs/decisions.md`).
3. Register the `<Route>` in `apps/web/src/app/router/AppRouter.tsx` with `React.lazy`.
4. If the page needs API data, add hooks under `features/<name>/hooks/` using `request()` from `lib/api` with a shared Zod schema, and follow the polling/invalidation conventions of Overview/Quality (background-paused `refetchInterval`, stream-event invalidation).
5. If the page has a table, reuse the virtualized `vtable` pattern (ADR 0007): explicit `role="table"`/`row`/`cell`, `aria-rowcount`/`aria-rowindex`, sticky header.
6. Add a sidebar link in `app/layout/Sidebar.tsx`.
7. Verify: `npm run typecheck`, `npm test -w @apm/web`, `npm run build -w @apm/web`, `npm run check:bundle`, and an e2e spec under `apps/web/e2e/` (plus an axe check if it's a new user-facing page).
