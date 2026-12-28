import type {
  PreventionPolicy,
  SimDiseaseParams,
} from '../../features/simulator/engine/types'

/**
 * Structured scenario draft produced by the AI Response Planner (or the
 * offline template planner). This is the trust boundary output — the
 * frontend schema-validates it, the user reviews/edits it, and only then
 * is it converted into a ScenarioDraft for the deterministic engine.
 * The AI never produces simulation results — only configuration.
 */
export interface ScenarioPlanDraft {
  /** Existing catalogue disease id, OR `disease` for a custom pathogen. */
  diseaseId?: string | undefined
  disease?: SimDiseaseParams | undefined
  regionIds: string[]
  originRegionId: string
  initialInfectious: number
  initialExposed: number
  durationDays: number
  policies: PreventionPolicy[]
  assumptions: string[]
  warnings: string[]
  /** Questions the planner could not resolve — shown to the user. */
  clarifications?: string[] | undefined
}

export interface PlanResult {
  draft: ScenarioPlanDraft
  /** 'ai' = backend model; 'offline-template' = local fallback (NOT AI). */
  source: 'ai' | 'offline-template'
  note?: string | undefined
}
