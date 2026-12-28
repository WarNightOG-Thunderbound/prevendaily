import type { EventCategory, EventEffects, SimDiseaseParams } from '../../features/simulator/engine/types'

/**
 * Structured event draft produced by the AI Event Creator (or the
 * offline template interpreter). The frontend NEVER calls an AI provider
 * directly — it calls our own backend endpoint (`/api/ai/event` or the
 * URL in VITE_AI_ENDPOINT), which proxies to the provider server-side.
 *
 * `proposedDisease` is only present for disease-introduction events.
 */
export interface EventDraft {
  name: string
  category: EventCategory
  description: string
  regionIds: string[]
  startDay: number
  durationDays?: number | undefined
  effects: EventEffects
  assumptions: string[]
  /** True when the scenario is invented rather than evidence-based. */
  fictional: boolean
  proposedDisease?: SimDiseaseParams | undefined
}

export interface GenerateEventResult {
  draft: EventDraft
  /** 'ai' = returned by backend model; 'offline-template' = local fallback. */
  source: 'ai' | 'offline-template'
  /** Optional human-readable note (e.g. "backend unavailable, used templates"). */
  note?: string
}

export interface EventContext {
  availableRegionIds: string[]
  durationDays: number
  existingDiseaseIds: string[]
}
