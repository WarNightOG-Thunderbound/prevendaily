import { interpretLocally } from './localInterpreter'
import { validateEventDraft } from './validate'
import type { EventContext, GenerateEventResult } from './types'

/**
 * AI event generation client.
 *
 * The frontend calls OUR backend endpoint (same-origin `/api/ai/event` by
 * default, or VITE_AI_ENDPOINT when the worker lives on another origin).
 * The backend proxies to the AI provider — the provider API key never
 * reaches the browser.
 *
 * If the backend is unreachable or unconfigured, we fall back to the
 * offline template interpreter and clearly mark the result.
 */

const ENDPOINT = import.meta.env.VITE_AI_ENDPOINT ?? '/api/ai/event'
const TIMEOUT_MS = 20_000

export async function generateEvent(
  prompt: string,
  ctx: EventContext,
): Promise<GenerateEventResult> {
  const trimmed = prompt.trim()
  if (!trimmed) throw new Error('Describe the event first.')

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: trimmed,
        context: {
          availableRegionIds: ctx.availableRegionIds,
          durationDays: ctx.durationDays,
          existingDiseaseIds: ctx.existingDiseaseIds,
        },
      }),
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (!res.ok) throw new Error(`Backend returned ${res.status}`)
    const body = (await res.json()) as { draft?: unknown }

    const validation = validateEventDraft(body.draft, {
      availableRegionIds: ctx.availableRegionIds,
      durationDays: ctx.durationDays,
    })
    if (!validation.ok) {
      // Backend returned something unusable — fall back rather than show garbage.
      return fallback(prompt, ctx, `AI output failed validation: ${validation.errors.join(', ')}`)
    }
    return { draft: validation.draft, source: 'ai' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'request failed'
    return fallback(prompt, ctx, `AI backend unavailable (${msg})`)
  }
}

function fallback(prompt: string, ctx: EventContext, note: string): GenerateEventResult {
  const draft = interpretLocally(prompt, ctx)
  const validation = validateEventDraft(draft, {
    availableRegionIds: ctx.availableRegionIds,
    durationDays: ctx.durationDays,
  })
  if (!validation.ok) {
    // Interpreter produced something invalid — return a minimal safe draft.
    return {
      draft: {
        name: 'Custom event (unclassified)',
        category: 'custom',
        description: `Could not interpret: "${prompt.slice(0, 140)}"`,
        regionIds: [],
        startDay: 0,
        effects: {},
        assumptions: ['Manual parameters required.'],
        fictional: true,
      },
      source: 'offline-template',
      note: `${note}; fallback draft is minimal — edit before confirming.`,
    }
  }
  return { draft: validation.draft, source: 'offline-template', note }
}
