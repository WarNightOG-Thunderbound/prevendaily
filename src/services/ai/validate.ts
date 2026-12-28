import type { EventCategory, EventEffects } from '../../features/simulator/engine/types'
import type { EventDraft } from './types'

const CATEGORIES: EventCategory[] = [
  'disease-introduction',
  'mutation',
  'environmental',
  'population-movement',
  'healthcare-capacity',
  'intervention',
  'vaccination-campaign',
  'closure',
  'custom',
]

const EFFECT_KEYS: (keyof EventEffects)[] = [
  'betaMultiplier',
  'mobilityMultiplier',
  'vectorCapacityMultiplier',
  'contactMultiplier',
  'vaccinationFraction',
  'dailyExposedInflow',
  'initialInfectious',
  'healthcareCapacityIndex',
]

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function isStrArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string')
}

/**
 * Runtime validation of an AI-produced event draft.
 * Never trust raw model output — this is the trust boundary.
 */
export function validateEventDraft(
  raw: unknown,
  ctx: { availableRegionIds: string[]; durationDays: number },
): { ok: true; draft: EventDraft } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: ['draft is not an object'] }
  }
  const d = raw as Record<string, unknown>

  if (typeof d.name !== 'string' || d.name.trim().length === 0) errors.push('name missing')
  if (!CATEGORIES.includes(d.category as EventCategory)) errors.push('invalid category')
  if (typeof d.description !== 'string') errors.push('description missing')
  if (!isStrArray(d.regionIds)) errors.push('regionIds must be string[]')
  else {
    for (const rid of d.regionIds) {
      if (!ctx.availableRegionIds.includes(rid)) errors.push(`unknown region: ${rid}`)
    }
  }
  if (!isNum(d.startDay) || d.startDay < 0 || d.startDay > ctx.durationDays) {
    errors.push('startDay out of range')
  }
  if (d.durationDays !== undefined && (!isNum(d.durationDays) || d.durationDays <= 0)) {
    errors.push('durationDays must be a positive number')
  }
  if (typeof d.effects !== 'object' || d.effects === null) {
    errors.push('effects missing')
  } else {
    const fx = d.effects as Record<string, unknown>
    for (const k of Object.keys(fx)) {
      if (!EFFECT_KEYS.includes(k as keyof EventEffects)) errors.push(`unknown effect key: ${k}`)
      else if (!isNum(fx[k])) errors.push(`effect ${k} must be a number`)
    }
    // Range sanity checks.
    for (const k of ['betaMultiplier', 'mobilityMultiplier', 'vectorCapacityMultiplier', 'contactMultiplier'] as const) {
      const v = fx[k]
      if (v !== undefined && (v as number) <= 0) errors.push(`${k} must be > 0`)
    }
    for (const k of ['vaccinationFraction'] as const) {
      const v = fx[k]
      if (v !== undefined && ((v as number) < 0 || (v as number) > 1))
        errors.push(`${k} must be in [0,1]`)
    }
  }
  if (d.assumptions !== undefined && !isStrArray(d.assumptions)) errors.push('assumptions must be string[]')
  if (d.fictional !== undefined && typeof d.fictional !== 'boolean') errors.push('fictional must be boolean')

  if (errors.length > 0) return { ok: false, errors }

  const draft: EventDraft = {
    name: (d.name as string).trim(),
    category: d.category as EventCategory,
    description: d.description as string,
    regionIds: d.regionIds as string[],
    startDay: d.startDay as number,
    effects: d.effects as EventEffects,
    assumptions: (d.assumptions as string[] | undefined) ?? [],
    fictional: d.fictional !== false,
  }
  if (d.durationDays !== undefined) draft.durationDays = d.durationDays as number
  if (d.proposedDisease !== undefined) {
    // Light validation of proposed disease params.
    const pd = d.proposedDisease as Record<string, unknown>
    if (typeof pd.name === 'string' && isNum(pd.beta) && isNum(pd.sigma) && isNum(pd.gamma)) {
      draft.proposedDisease = d.proposedDisease as EventDraft['proposedDisease']
    } else {
      errors.push('proposedDisease missing required numeric params')
      return { ok: false, errors }
    }
  }

  return { ok: true, draft }
}
