# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions are date-based during the hackathon.

## [Unreleased] — Simulator redesign (Phase 2)

### Added
- Multi-region deterministic simulation engine (`features/simulator/engine/`):
  SEIR for directly-transmitted diseases, simplified Ross–Macdonald
  vector–host model for dengue, mobility-coupled regions, scheduled events
  and interventions with full input validation. 14 engine unit tests.
- Region dataset: 18 demonstration regions (Pakistan-focused + neighbours)
  with real coordinates and approximate populations.
- Interactive simulator command centre: attack-rate map, region inspector
  with live compartment state, timeline (play/pause/reset/speed/scrubber),
  live stats bar, engine-generated event log, compartment/new-infection/
  regional charts, scenario comparison.
- Event & intervention panels: schedule disease introductions, mutations,
  environmental, movement, healthcare-capacity, intervention, vaccination,
  closure and custom events.
- AI Event Creator (CREATE EVENT): natural-language prompt → backend
  `/api/ai/event` → schema-validated draft → editable review panel →
  confirmed `SimulationEvent`. Offline template fallback when no backend.
- Cloudflare Worker AI proxy (`worker/`): minimal, secret-keyed, rate-limited,
  OpenAI-compatible; deploy docs in DEVELOPMENT.md.
- Editable map-boundary presentation config (`src/config/mapPresentation.ts`)
  separating disputed-territory labelling from simulation data.
- AI validation + interpreter unit tests (9 tests).

### Changed
- Simulator page fully rebuilt; old single-population SEIR calculator removed.
- Status badge "Modelled" relabelled "Model output" for clarity.

### Notes
- Live data ingestion, production detection, Hosting/Firebase deploy and
  worker deploy still require human action/API keys.

## [Unreleased] — Phase 1 foundation

### Added
- Vite + React 19 + TypeScript (strict mode) project scaffold.
- Tailwind CSS v4 theme with dark navy intelligence palette.
- Application shell: responsive layout, primary navigation, footer.
- Pages: Overview dashboard, Intelligence, Simulator, Diseases, Prevention, About/Methodology, 404.
- Domain models in `src/types/models.ts`: `DiseaseObservation`, `Source`, `Disease`,
  `SimulationConfig`, `Interventions`, `SimulationResult` — with nullable geo fields,
  separate observation/publication dates, and explicit `dataStatus` verification levels.
- Demonstration dataset (8 synthetic observations, 3 sources) — all flagged
  `isDemonstrationData` and labelled in the UI.
- Observation repository (`services/data/observations.ts`) with async/filterable API,
  ready for a Firestore swap.
- Leaflet/OpenStreetMap observation map with status-coloured markers, popups,
  source links, and unmappable-record disclosure.
- Intelligence page filters (disease, country, status, observed-since) that actually filter data.
- Statistical signal detection (`features/intelligence/anomaly.ts`): per disease×country
  ratio-vs-baseline heuristic; results labelled suspected signals only.
- SEIR transmission simulator (`features/simulator/sir.ts`): deterministic daily-step
  model with vaccination, isolation, masking/hygiene and distancing interventions;
  input validation; scenario comparison chart (Recharts).
- Disease catalogue with epidemiological parameters and prevention guidance.
- Firebase client config (Spark-compatible: Firestore + Hosting only) with
  `.env.example`, `firebase.json`, and `firestore.rules` (public read, admin write).
- Vitest unit tests for the simulator model and anomaly detector.

### Notes
- Live ingestion, production-grade detection, and Hosting deployment are planned for Phase 2.
