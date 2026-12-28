# Prevendaily

A public-health **outbreak intelligence** and **scenario-simulation** platform.

Prevendaily has two connected systems:

- **System A — Outbreak Intelligence**: collects public disease reports, normalises them into a
  consistent data model, detects unusual increases with statistical methods, and displays
  reported activity geographically with full source attribution.
- **System B — Outbreak Simulator**: lets users build hypothetical outbreak scenarios (disease,
  population, transmission parameters, interventions) and explore projected outcomes with an
  SEIR compartment model.

> ⚠️ **Status: interactive simulator + AI planner (pre-release).** The app runs on
> clearly-labelled **demonstration data**. Live ingestion, production signal
> detection, Firebase Hosting and Worker deployment are pending. See
> [DEVELOPMENT.md](DEVELOPMENT.md) for current status.

## What you can do

- **Response Simulator** — an outbreak command centre: pick a disease and regions,
  schedule targeted prevention policies (school closures on Fridays, overnight store
  curfews, transport capacity, vaccination campaigns, vector control) evaluated at
  hourly resolution, then play the deterministic simulation on a live map with
  timeline, charts, region inspector and scenario comparison.
- **AI Response Planner** — describe a scenario and response in plain language;
  the AI drafts a structured, editable configuration (never results). A secure
  Cloudflare Worker proxy holds the provider key; an offline template fallback is
  clearly labelled when no backend is configured.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

## Scripts

| Command           | Purpose                          |
| ----------------- | -------------------------------- |
| `npm run dev`     | Vite dev server                  |
| `npm run build`   | Type-check + production build    |
| `npm run preview` | Preview the production build     |
| `npm test`        | Run Vitest unit tests            |
| `npm run lint`    | Run oxlint                       |

## Stack

- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS v4, React Router, Recharts,
  Leaflet + OpenStreetMap (free tiles, no API key)
- **Backend/data**: Firebase **Spark** plan — Firestore + Hosting only. No Cloud Functions,
  no paid services. App works fully without Firebase configured (demo data mode).
- **AI events**: optional Cloudflare Worker proxy (`worker/`) holds the provider key
  server-side; falls back to a labelled offline interpreter when unconfigured.
- **Testing**: Vitest + Testing Library

## Repository layout

```
src/
  app/                  # Router + layout shell
  components/ui/        # Shared UI primitives
  pages/                # Route pages
  features/
    intelligence/       # Map, table, anomaly detection
    simulator/          # SEIR model + charts
    diseases/
    prevention/
  services/
    data/               # Observation repository + demo data
    firebase/           # Firestore config & queries (Spark-compatible)
  hooks/                # Data hooks
  types/                # Domain models (models.ts)
  test/                 # Test setup
docs/
firebase.json           # Hosting + Firestore rules wiring
firestore.rules         # Public-read / admin-write rules
.env.example            # Firebase client config template
```

## Documentation

- [DEVELOPMENT.md](DEVELOPMENT.md) — setup, git workflow, contribution guide, status
- [CHANGELOG.md](CHANGELOG.md) — development history
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — data model & system design

## Data integrity principles

- Every observation has a `dataStatus`: `confirmed`, `provisional`,
  `suspected-signal`, or `modelled`. Suspected signals are statistical anomalies —
  never presented as confirmed outbreaks.
- `observationDate` and `publicationDate` are stored separately.
- Demonstration records are flagged `isDemonstrationData` and labelled in the UI.
- Simulation outputs are always labelled hypothetical model results.
