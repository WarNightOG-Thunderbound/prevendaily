import type {
  PreventionPolicy,
  SimDiseaseParams,
  SimulationEvent,
} from './engine/types'

/**
 * A complete, editable scenario configuration that can be passed between
 * pages (AI planner → simulator, overview examples → simulator) via
 * react-router location state. The simulator validates everything again
 * through runScenario() before executing — drafts are never trusted.
 */
export interface ScenarioDraft {
  disease: SimDiseaseParams
  regionIds: string[]
  originRegionId: string
  initialInfectious: number
  initialExposed: number
  durationDays: number
  events: SimulationEvent[]
  policies: PreventionPolicy[]
  /** Human-readable label, e.g. "AI-planned scenario". */
  label?: string
  /** Provenance of the draft. */
  source?: 'ai' | 'offline-template' | 'example' | 'user'
  assumptions?: string[]
  warnings?: string[]
}
