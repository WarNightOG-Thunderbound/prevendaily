# Architecture

## System overview

```
┌─────────────────────────────────────────────────────────┐
│  React SPA (Vite + TS + Tailwind)                        │
│                                                          │
│  pages/  ──►  features/ (business logic, pure)           │
│                 │                                        │
│                 ▼                                        │
│  services/data/observations.ts  (repository interface)   │
│       │ demo impl          │ Firestore impl (Phase 2)    │
│       ▼                    ▼                             │
│  sampleObservations    Firestore `observations`          │
│  (isDemonstrationData) (public read, admin write)        │
└─────────────────────────────────────────────────────────┘
```

## Layers

- **types/** — single source of truth for domain entities. UI and services share these.
- **services/data/** — data access only. `getObservations(query)` is async and filterable;
  swap implementations without touching UI.
- **features/** — pure, unit-tested business logic:
  - `intelligence/anomaly.ts` — signal detection over observation series.
  - `simulator/sir.ts` — SEIR model; `validateConfig` guards all inputs.
- **pages/ + components/ui/** — presentation only; no business rules.

## Observation model highlights

- `observationDate` vs `publicationDate` are separate (events vs release).
- `latitude`/`longitude` nullable — unmappable records are disclosed, never geocoded by guess.
- `dataStatus`: confirmed | provisional | suspected-signal | modelled.
- `isDemonstrationData` forces UI labelling of synthetic records.

## Simulator model

SEIR compartments (S, E, I, R) integrated with daily Euler steps.
`beta_eff = beta · contact · distancing · (1 − isolation)`; vaccination moves a
fraction of the population to R at t=0. Outputs are hypothetical model results.
