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
| SEIR simulator + interventions + charts + comparison | ✅ Done (basic model) |
| Diseases & Prevention pages | ✅ Done (curated catalogue) |
| Firestore client + security rules | ✅ Configured, not yet populated |
| Live data ingestion pipeline | ⬜ Planned (Phase 2) |
| Firebase project + Hosting deployment | ⬜ Requires human action |
| Authentication | ⬜ Not required yet |

## Contributing

1. Branch from `main`, implement, add tests for business logic.
2. Run `npm test` and `npm run build` before pushing.
3. Open a PR describing what works and what is still planned.
