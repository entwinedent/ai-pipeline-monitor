# Runbook: deployment

## Host: Render (free tier)

Chosen over Fly.io and Railway after checking current limits (Dec 2026):

|         | Render free                        | Railway free                   | Fly.io                           |
| ------- | ---------------------------------- | ------------------------------ | -------------------------------- |
| RAM/CPU | 512 MB / <1 vCPU                   | 0.5 GB / 1 vCPU                | pay-as-you-go, no real free tier |
| Sleep   | after 15 min idle (~1 min wake)    | after 5–10 min _outbound_ idle | machines bill while running      |
| Cost    | $0, 750 instance-hrs/mo            | $0, $5 usage credit/mo         | ~$2+/mo minimum                  |
| Deploy  | GitHub auto-deploy, Docker or Node | GitHub auto-deploy, Docker     | `fly deploy` CLI or GitHub app   |

Render fits: the app is a single long-lived Node process, needs no disk, and
the Dockerfile is already multi-stage. **The service must run as exactly one
instance** — all state (trace store, scenario manager, anomaly detector, SSE
hub) is in-memory, so a second instance would split the demo. Render free
tier is single-instance by definition; do not scale up.

### Render setup

1. New → Web Service → connect this repo.
2. Runtime: **Docker** (uses the repo `Dockerfile`).
3. Env vars (see `.env.example`):

   | Var                    | Value                                                         |
   | ---------------------- | ------------------------------------------------------------- |
   | `PUBLIC_ORIGIN`        | `https://<your-service>.onrender.com`                         |
   | `DEMO_KEY`             | random 48-hex secret — **required**, see below                |
   | `DEMO_DIRECTOR`        | `true`                                                        |
   | `TRAFFIC_RATE_PER_SEC` | `3`                                                           |
   | `PORT`                 | `8787` (Render injects `PORT`; the Dockerfile defaults to it) |

   Store `DEMO_KEY` in Render's env var UI and in GitHub secrets if the smoke
   workflow needs it — never commit it.

4. Deploys auto-run on push to `main` after CI passes. Branch protection on
   `main` should require the `CI`, `E2E`, and `Lighthouse` checks.

PR preview deploys: Render supports them on paid workspace plans; on free,
rely on the e2e workflow which runs the full suite against a production build
on every PR.

## Public safety model

- `PUBLIC_ORIGIN` locks CORS to the deployed origin and engages the scenario
  guards. `DEMO_KEY` adds the `X-Demo-Key` header requirement.
- `POST /api/scenarios/:name/start|stop` then requires `X-Demo-Key`, plus a
  30 s cooldown between starts, a 10 min max `durationMs`, and a 12 req/min
  per-IP limit (all return `429`/`401` typed errors).
- `DEMO_DIRECTOR=true` runs each scenario ~60 s every ~4 min server-side, so
  visitors always see anomaly activity without any manual trigger.
- `GET` endpoints stay public — the dashboard is the demo.
- SSE is capped at 5 connections/IP and 200 total (`503` + `Retry-After`).

## SSE behind the proxy

The stream already sends `Cache-Control: no-cache`, a 15 s heartbeat, and now
`X-Accel-Buffering: no`. Render's proxy does not compress SSE responses
(hono/node-server does not compress), and its idle timeout tolerates the
heartbeat cadence. If a host buffers events, the heartbeat keeps the
connection warm; verify with `curl -N https://<host>/api/stream`.

## Cold starts

Free-tier hosts sleep after idle. First request takes ~30–60 s. The web app
surfaces this: API calls that fail at the network layer become a friendly
"Cannot reach the server — a free-tier demo may be waking up" `ApiError`
(status 0, retried automatically), and the Live Feed badge cycles through
Reconnecting → Live once the server is up. `npm run test:live` smoke test
allows 90 s for this reason.

## Post-deploy verification

```bash
# Smoke test against the live URL (health, /live, /quality, auth probe)
LIVE_URL=https://<your-service>.onrender.com npm run test:live

# One-off Lighthouse run on the live site — record separately from localhost
npx lighthouse https://<your-service>.onrender.com/live \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output=html --chrome-flags="--headless" \
  --output-path=./docs/case-study/assets/lighthouse-live
```

Save the live numbers under `docs/case-study/assets/` next to the localhost
reports — real-network latency makes them a separate data point.

## Local production-mode check

```bash
npm run build
npm run start:prod        # builds web, then serves SPA+API on :8787
```

`start:prod` sets `NODE_ENV=production`, `SERVE_STATIC=true`, and
`STORE_CAPACITY=10000`. Deep links like `/traces/:id` resolve via the SPA
fallback. Override any of these with real env vars.

## Docker

```bash
docker build -t ai-pipeline-monitor .
docker run -p 8787:8787 \
  -e PUBLIC_ORIGIN=https://example.com \
  -e DEMO_KEY=<secret> \
  -e DEMO_DIRECTOR=true \
  ai-pipeline-monitor
```

The image runs as the non-root `node` user and healthchecks `GET /health`.
