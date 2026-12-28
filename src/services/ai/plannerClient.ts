import { planLocally } from './localPlanner'
import { validateScenarioPlan } from './validatePlan'
import type { PlanResult, ScenarioPlanDraft } from './plannerTypes'

/**
 * AI Response Planner client.
 *
 * Calls OUR backend `/api/ai/plan` endpoint (or VITE_AI_ENDPOINT origin +
 * /api/ai/plan). The provider API key never reaches the browser. Output is
 * schema-validated; on any failure we fall back to the offline template
 * planner and clearly mark the result as non-AI.
 */

const ENDPOINT = (() => {
  const env = import.meta.env.VITE_AI_ENDPOINT as string | undefined
  if (!env) return '/api/ai/plan'
  // If the env points at the event endpoint, derive the plan endpoint.
  if (env.endsWith('/api/ai/event')) return env.replace(/\/api\/ai\/event$/, '/api/ai/plan')
  return env
})()
const TIMEOUT_MS = 30_000

export async function generateScenarioPlan(
  prompt: string,
  availableRegionIds: string[],
): Promise<PlanResult> {
  const trimmed = prompt.trim()
  if (!trimmed) throw new Error('Describe the scenario first.')

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: trimmed,
        context: { availableRegionIds },
      }),
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (!res.ok) throw new Error(`Backend returned ${res.status}`)
    const body = (await res.json()) as { plan?: unknown; draft?: unknown }
    const raw = body.plan ?? body.draft

    const validation = validateScenarioPlan(raw, { durationDays: 160 })
    if (!validation.ok) {
      return fallback(prompt, availableRegionIds, `AI output failed validation: ${validation.errors.join(', ')}`)
    }
    return { draft: validation.draft, source: 'ai' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'request failed'
    return fallback(prompt, availableRegionIds, `AI backend unavailable (${msg})`)
  }
}

function fallback(prompt: string, availableRegionIds: string[], note: string): PlanResult {
  const draft = planLocally(prompt, availableRegionIds)
  const validation = validateScenarioPlan(draft, { durationDays: 160 })
  if (!validation.ok) {
    return {
      draft: {
        diseaseId: 'influenza',
        regionIds: availableRegionIds,
        originRegionId: availableRegionIds[0] ?? 'lahore',
        initialInfectious: 50,
        initialExposed: 0,
        durationDays: 90,
        policies: [],
        assumptions: ['Minimal fallback draft — configure manually.'],
        warnings: [note],
      },
      source: 'offline-template',
      note: `${note}; minimal fallback draft — configure manually.`,
    }
  }
  return { draft: validation.draft, source: 'offline-template', note }
}

export type { ScenarioPlanDraft }
