# Development guide

## Prerequisites

- Node.js **≥ 24** (Firebase JS SDK v13 requires it) and npm
- Git
- Optional: Firebase CLI (`npm i -g firebase-tools`) for deployment

## Setup

```bash
git clone <repo-url>
cd Prevendaily
npm install
npm run dev
```

The app runs immediately on bundled **demonstration data** — no accounts or API keys needed.

### Optional: Firebase configuration

1. Create a Firebase project on the **Spark (free)** plan.
2. Enable **Firestore** and **Firebase Hosting**.
3. Copy `.env.example` to `.env.local` and fill in the web-app config values
   (Firebase Console → Project settings → Your apps). These are public client
   identifiers, not secrets.
4. Deploy rules: `firebase deploy --only firestore:rules`

Without `.env.local`, the app stays in demo-data mode.

## Commands

| Command           | Purpose                                        |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Dev server with HMR                           |
| `npm run build`   | `tsc -b` typecheck + Vite production build     |
| `npm test`        | Vitest unit tests (`src/**/*.test.ts`)         |
| `npm run lint`    | oxlint                                         |
| `npm run preview` | Serve the production build locally             |

## Optional: AI Event Creator backend (Cloudflare Worker)

The simulator's CREATE EVENT feature calls our own `/api/ai/event` endpoint.
Firebase Spark cannot run server-side code (Cloud Functions = Blaze), so a
minimal **Cloudflare Worker** (free tier, 100k req/day) proxies to the AI
provider and holds the API key as a server-side secret.

```bash
cd worker
npm install
npx wrangler secret put AI_API_KEY   # provider key — never commit
npx wrangler secret put AI_MODEL     # e.g. gpt-4o-mini
npx wrangler deploy
```

Then set `VITE_AI_ENDPOINT=https://<worker>.<subdomain>.workers.dev/api/ai/event`
in `.env.local`. For local dev: `cd worker && npx wrangler dev` (Vite proxies
`/api` → `localhost:8787`). Without a backend, CREATE EVENT falls back to a
clearly-labelled **offline template interpreter** — the app stays usable.

All AI output is schema-validated (`src/services/ai/validate.ts`) before the
user can review and confirm it. The key never reaches the browser.

## Git workflow

- `main` is the integration branch; keep it deployable.
- Use short-lived feature branches for substantial work:
  `git checkout -b feat/intelligence-map`.
- Commit messages follow Conventional Commits:
  `feat: …`, `fix: …`, `chore: …`, `docs: …`, `test: …`.
- Only commit working, verified code. Update `CHANGELOG.md` for user-visible changes.
- Never commit `.env.local`, credentials, or service-account keys.

## Architecture rules

- **Strict TypeScript** is enforced (`strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`).
- Keep data access in `src/services/`, business logic in `src/features/*/`
  (pure functions, unit-tested), UI in `src/pages/` and `src/components/`.
- New data sources must produce `DiseaseObservation` records — see
  `src/types/models.ts`. Nullable fields stay nullable; never fabricate
  coordinates or dates.
- Any new dataset that is not from a live source must set
  `isDemonstrationData: true`.
- Statistical flags are `suspected-signal`, never `confirmed`.
- Simulation parameters must be validated via `validateConfig` before running.

## Firebase / Spark constraints

- **Allowed**: Firestore (reads/writes within free quotas), Hosting, Auth (if later needed).
- **Not allowed without Blaze**: Cloud Functions, scheduled jobs, server-side APIs.
  If a feature needs server execution, propose a free alternative first
  (e.g. build-time ingestion, Cloudflare Workers cron) and document the trade-off.
- Firestore rules: public read on `observations`/`sources`, writes require an
  `admin` custom claim. The client never writes.

## Current implementation status

| Area | Status |
| ---- | ------ |
| App shell, routing, responsive layout | ✅ Done |
| Domain models (observations, diseases, simulation) | ✅ Done |
| Observation repository + demo dataset | ✅ Done (demo data only) |
| Intelligence map (Leaflet/OSM) + filters + table | ✅ Done |
| Statistical signal detection (simple ratio heuristic) | ✅ Done (Phase 1 heuristic) |
| Multi-region simulation engine (SEIR + vector-host, events, interventions) | ✅ Done |
| Interactive simulator: timeline, map, inspector, charts, comparison | ✅ Done |
| AI Event Creator: service, validation, review UI, offline fallback | ✅ Done |
| AI backend proxy (Cloudflare Worker) | ✅ Code ready — needs deploy + key |
| Diseases & Prevention pages | ✅ Done (curated catalogue) |
| Firestore client + security rules | ✅ Configured, not yet populated |
| Live data ingestion pipeline | ⬜ Planned (Phase 2) |
| Firebase project + Hosting deployment | ⬜ Requires human action |
| Authentication | ⬜ Not required yet |

### Simulator architecture

- `src/features/simulator/engine/` — deterministic engine. `run.ts` precomputes
  every day (snapshot per day) so the timeline can scrub freely. SEIR for
  directly-transmitted diseases; simplified Ross–Macdonald vector–host model
  for dengue; regions coupled via a documented mobility-mixing term.
- `regions.ts` — 18 demonstration regions (Pakistan-focused + neighbours).
  Populations are approximate metro estimates — replace with census data.
- `events`/`interventions` resolve to per-region-per-day modifiers; all inputs
  validated by `validateScenario` before execution.
- `src/services/ai/` — event-draft generation: backend call → schema
  validation → user review → `SimulationEvent`. Offline template fallback.
- `worker/` — Cloudflare Worker AI proxy (see above).
- `src/config/mapPresentation.ts` — editable boundary-presentation policy
  (Palestine label, Pakistan-administered Kashmir, disputed-area disclaimer)
  kept separate from simulation logic.

## Contributing

1. Branch from `main`, implement, add tests for business logic.
2. Run `npm test` and `npm run build` before pushing.
3. Open a PR describing what works and what is still planned.
