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

Metapopulation engine (`features/simulator/engine/`): each region runs a
compartment model — SEIR for directly-transmitted diseases, a simplified
Ross–Macdonald-style vector–host model (human SEIR + infectious mosquitoes)
for vector-borne diseases — coupled through a documented mobility-mixing
term. Regions exchange infectious prevalence proportional to `mixing`
coefficients; mosquitoes do not move between regions (humans carry the
infection, approximated by an import term).

**Time model**: hourly sub-steps (24/day, dt = 1/24) aggregated into daily
snapshots. Events and legacy interventions are day-granular (constant
across the day's hours); `PreventionPolicy` objects are evaluated per hour
so overnight windows and weekday schedules are honoured exactly.

**Policies** (`engine/policies.ts`): targeted measures (stores, schools,
transport, vectors, eligible population, general, healthcare, custom) with
days-of-week + hour-window schedules, compliance and priority. Overlap rule:
prevented fractions add linearly per channel and floor at 0.02 — a documented
approximation, not a behavioural model. Vaccination policies move a daily
capacity up to a coverage target.

Outputs are hypothetical model results — never predictions.
