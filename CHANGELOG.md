# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions are date-based during the hackathon.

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
