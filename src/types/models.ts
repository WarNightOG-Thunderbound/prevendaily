/**
 * Core domain models for Prevendaily.
 *
 * Design notes:
 * - All date fields are ISO-8601 strings (YYYY-MM-DD or full timestamp).
 * - `observationDate` and `publicationDate` are deliberately separate:
 *   a report may describe events from last week but be published today.
 * - Geographic fields are nullable: not every credible source provides
 *   coordinates, and we never fabricate them.
 * - `dataStatus` distinguishes confirmed reports from provisional
 *   information, suspected signals and modelled outputs so the UI can
 *   never present an unverified signal as a confirmed outbreak.
 */

/** Confidence / verification level attached to an observation. */
export type DataStatus =
  | 'confirmed' // verified by the reporting authority
  | 'provisional' // official but subject to revision
  | 'suspected-signal' // statistical anomaly, NOT a confirmed outbreak
  | 'modelled' // output of a simulation or estimation model

/** Relative credibility tier of the reporting source. */
export type SourceQuality = 'primary' | 'official' | 'aggregator' | 'media'

export interface Source {
  id: string
  name: string
  /** Base URL of the publisher (e.g. "https://www.who.int"). */
  url: string
  quality: SourceQuality
  /** ISO date when this source was last successfully ingested, if known. */
  lastIngestedAt?: string
}

/** A single disease observation ingested from a public source. */
export interface DiseaseObservation {
  id: string
  sourceId: string
  /** Direct URL to this specific report, when available. */
  sourceUrl?: string

  disease: string
  /** Causative pathogen / agent, when known (e.g. "Influenza A(H3N2)"). */
  pathogen?: string
  /** What was measured: "cases", "deaths", "hospitalisations", "positivity-rate", ... */
  indicator: string
  /** Numeric value of the indicator for the reporting period. */
  value: number
  unit?: string

  country: string
  province?: string
  district?: string
  city?: string
  /** Decimal degrees. Null when the source does not provide coordinates. */
  latitude: number | null
  longitude: number | null

  /** Date the observed events occurred / period covered (ISO date). */
  observationDate: string
  /** Date the source published the report (ISO date). */
  publicationDate: string
  /** Human-readable reporting period, e.g. "2026-W48" or "Jan 2026". */
  reportingPeriod?: string

  dataStatus: DataStatus
  sourceQuality: SourceQuality
  /** Free-text caveats, e.g. "under-ascertainment likely", "provisional count". */
  confidenceNotes?: string

  /** True for bundled demonstration records — never for real ingested data. */
  isDemonstrationData: boolean

  createdAt: string
}

/** Reference catalogue entry for a disease the platform tracks. */
export interface Disease {
  id: string
  name: string
  pathogen: string
  /** Short description shown in the Disease Explorer. */
  description: string
  /** Typical incubation period range in days. */
  incubationDays: { min: number; max: number }
  /** Typical infectious period in days. */
  infectiousDays: { min: number; max: number }
  /** Published/basic reproduction number range for context. */
  r0Range: { min: number; max: number }
  /** Transmission route summary. */
  transmission: string
  /** WHO priority-pathogen / relevant category, if applicable. */
  category?: string
  /** Curated prevention guidance (non-diagnostic, general public health). */
  prevention: string[]
  /** Credible reference URLs (WHO, CDC, etc.). */
  references: { label: string; url: string }[]
}

/* ------------------------------------------------------------------ */
/* Outbreak Simulator models                                           */
/* ------------------------------------------------------------------ */

/** Interventions a user can apply in a simulation scenario. */
export interface Interventions {
  /** Fraction of the population effectively immunised at t=0 (0–1). */
  vaccinationCoverage: number
  /** Fraction of infectious individuals isolated each day (0–1). */
  isolationRate: number
  /** Contact-rate multiplier from masking/hygiene (0–1; 1 = no effect). */
  contactMultiplier: number
  /** Contact-rate multiplier from general distancing (0–1; 1 = no effect). */
  distancingMultiplier: number
}

export const NO_INTERVENTIONS: Interventions = {
  vaccinationCoverage: 0,
  isolationRate: 0,
  contactMultiplier: 1,
  distancingMultiplier: 1,
}

export interface SimulationConfig {
  diseaseId: string
  /** Label shown in comparisons, e.g. "Baseline", "High vaccination". */
  scenarioName: string
  /** Total simulated population. */
  population: number
  /** Initial number of infectious individuals. */
  initialInfected: number
  /** Simulation length in days. */
  durationDays: number
  /**
   * Transmission assumptions. `beta` is the effective contact rate;
   * `gamma` is the recovery rate (1 / infectious period in days).
   * Pre-filled from the selected disease's published ranges.
   */
  beta: number
  gamma: number
  /** Rate of progression from exposed to infectious (1 / incubation days). */
  sigma: number
  interventions: Interventions
}

/** One row of simulated output — counts are modelled, not observed. */
export interface SimulationDay {
  day: number
  susceptible: number
  exposed: number
  infectious: number
  recovered: number
  /** Daily new infections (incidence). */
  newInfections: number
  /** Daily new recoveries/removals. */
  newRecoveries: number
}

export interface SimulationResult {
  config: SimulationConfig
  /** Whether this run produced any interventions. */
  hasInterventions: boolean
  /** Attack rate: cumulative infections / population. */
  attackRate: number
  /** Peak daily prevalence of infectious individuals. */
  peakInfectious: number
  /** Day on which peak infectious prevalence occurred. */
  peakDay: number
  /** Total ever infected by end of simulation. */
  totalInfected: number
  /** Daily series for charting. */
  series: SimulationDay[]
  /** Effective reproduction context: R0 = beta/gamma for the configured rates. */
  basicReproductionNumber: number
}
