import { REGIONS } from '../../features/simulator/engine/regions'
import type { PolicyTarget, PreventionPolicy } from '../../features/simulator/engine/types'
import type { ScenarioPlanDraft } from './plannerTypes'

const VALID_TARGETS: PolicyTarget[] = [
  'general-population',
  'commercial-stores',
  'schools',
  'public-transport',
  'eligible-population',
  'mosquito-vectors',
  'healthcare',
  'custom',
]

const REGION_IDS = new Set(REGIONS.map((r) => r.id))

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}
function isStrArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string')
}

function validatePolicy(raw: unknown, index: number, durationDays: number, errors: string[]): PreventionPolicy | null {
  if (typeof raw !== 'object' || raw === null) {
    errors.push(`policies[${index}] is not an object`)
    return null
  }
  const p = raw as Record<string, unknown>
  const tag = `policies[${index}]`
  if (typeof p.name !== 'string' || !p.name.trim()) errors.push(`${tag}.name missing`)
  const VALID_CATEGORIES = ['movement','closure','capacity','vaccination','vector-control','healthcare','custom']
  if (p.category !== undefined && !VALID_CATEGORIES.includes(p.category as string)) {
    errors.push(`${tag}.category invalid`)
  }
  if (!VALID_TARGETS.includes(p.target as PolicyTarget)) errors.push(`${tag}.target invalid`)
  if (!isStrArray(p.regionIds)) errors.push(`${tag}.regionIds must be string[]`)
  else for (const rid of p.regionIds) {
    if (!REGION_IDS.has(rid)) errors.push(`${tag}: unknown region ${rid}`)
  }
  if (!isNum(p.startDay) || p.startDay < 0 || p.startDay > durationDays) {
    errors.push(`${tag}.startDay out of range`)
  }
  if (p.endDay !== undefined && (!isNum(p.endDay) || p.endDay <= (p.startDay as number))) {
    errors.push(`${tag}.endDay must be > startDay`)
  }
  if (!isNum(p.compliance) || p.compliance < 0 || p.compliance > 1) {
    errors.push(`${tag}.compliance must be in [0,1]`)
  }
  const sched = p.schedule as Record<string, unknown> | undefined
  if (sched !== undefined) {
    if (sched.daysOfWeek !== undefined) {
      if (!Array.isArray(sched.daysOfWeek) || !sched.daysOfWeek.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
        errors.push(`${tag}.schedule.daysOfWeek must be integers 0–6`)
      }
    }
    if (sched.startHour !== undefined && (!Number.isInteger(sched.startHour) || (sched.startHour as number) < 0 || (sched.startHour as number) > 23)) {
      errors.push(`${tag}.schedule.startHour must be 0–23`)
    }
    if (sched.endHour !== undefined && (!Number.isInteger(sched.endHour) || (sched.endHour as number) < 1 || (sched.endHour as number) > 24)) {
      errors.push(`${tag}.schedule.endHour must be 1–24`)
    }
  }
  const fx = p.effects as Record<string, unknown> | undefined
  if (fx !== undefined && (typeof fx !== 'object' || fx === null)) {
    errors.push(`${tag}.effects must be an object`)
  }
  if (errors.length > 0) return null

  return {
    id: typeof p.id === 'string' && p.id ? p.id : `ai-pol-${index}-${Date.now()}`,
    name: (p.name as string).trim(),
    description: typeof p.description === 'string' ? p.description : '',
    category: (p.category as PreventionPolicy['category']) ?? 'custom',
    target: p.target as PolicyTarget,
    regionIds: (p.regionIds as string[]) ?? [],
    startDay: p.startDay as number,
    ...(p.endDay !== undefined ? { endDay: p.endDay as number } : {}),
    schedule: {
      ...(sched?.daysOfWeek !== undefined ? { daysOfWeek: sched.daysOfWeek as number[] } : {}),
      startHour: (sched?.startHour as number | undefined) ?? 0,
      endHour: (sched?.endHour as number | undefined) ?? 24,
    },
    effects: (fx ?? {}) as PreventionPolicy['effects'],
    compliance: p.compliance as number,
    priority: isNum(p.priority) ? (p.priority as number) : 0,
    enabled: p.enabled !== false,
    origin: 'ai-draft',
  }
}

/**
 * Runtime validation of an AI-produced scenario plan. This is the trust
 * boundary — raw model output is never executed without passing here and
 * without explicit user review.
 */
export function validateScenarioPlan(
  raw: unknown,
  opts: { durationDays: number },
): { ok: true; draft: ScenarioPlanDraft } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: ['plan is not an object'] }
  }
  const d = raw as Record<string, unknown>

  if (d.regionIds !== undefined && !isStrArray(d.regionIds)) errors.push('regionIds must be string[]')
  if (d.regionIds !== undefined) {
    for (const rid of d.regionIds as string[]) {
      if (!REGION_IDS.has(rid)) errors.push(`unknown region: ${rid}`)
    }
  }
  if (d.originRegionId !== undefined && typeof d.originRegionId !== 'string') {
    errors.push('originRegionId must be a string')
  }
  if (d.originRegionId !== undefined && !REGION_IDS.has(d.originRegionId as string)) {
    errors.push(`unknown originRegionId: ${d.originRegionId}`)
  }
  for (const k of ['initialInfectious', 'initialExposed'] as const) {
    if (d[k] !== undefined && (!isNum(d[k]) || (d[k] as number) < 0 || (d[k] as number) > 1e7)) {
      errors.push(`${k} out of range`)
    }
  }
  const dur = d.durationDays ?? opts.durationDays
  if (!isNum(dur) || dur < 7 || dur > 730) errors.push('durationDays must be 7–730')
  if (d.policies !== undefined && !Array.isArray(d.policies)) errors.push('policies must be an array')
  if (d.assumptions !== undefined && !isStrArray(d.assumptions)) errors.push('assumptions must be string[]')
  if (d.warnings !== undefined && !isStrArray(d.warnings)) errors.push('warnings must be string[]')
  if (d.clarifications !== undefined && !isStrArray(d.clarifications)) errors.push('clarifications must be string[]')

  // disease: either diseaseId (catalogue) or a disease params object
  if (d.diseaseId !== undefined && typeof d.diseaseId !== 'string') errors.push('diseaseId must be a string')
  if (d.disease !== undefined) {
    const dis = d.disease as Record<string, unknown>
    if (typeof dis.name !== 'string' || !isNum(dis.beta) || !isNum(dis.sigma) || !isNum(dis.gamma)) {
      errors.push('disease object requires name, beta, sigma, gamma')
    } else if (dis.modelType !== 'seir' && dis.modelType !== 'vector-host') {
      errors.push('disease.modelType must be seir or vector-host')
    }
  }
  if (d.diseaseId === undefined && d.disease === undefined) {
    errors.push('either diseaseId or disease is required')
  }

  const policies: PreventionPolicy[] = []
  if (Array.isArray(d.policies)) {
    d.policies.forEach((p, i) => {
      const valid = validatePolicy(p, i, dur as number, errors)
      if (valid) policies.push(valid)
    })
  }

  if (errors.length > 0) return { ok: false, errors }

  const draft: ScenarioPlanDraft = {
    regionIds: (d.regionIds as string[] | undefined) ?? [],
    originRegionId: (d.originRegionId as string | undefined) ?? (d.regionIds as string[] | undefined)?.[0] ?? 'lahore',
    initialInfectious: (d.initialInfectious as number | undefined) ?? 50,
    initialExposed: (d.initialExposed as number | undefined) ?? 0,
    durationDays: dur as number,
    policies,
    assumptions: (d.assumptions as string[] | undefined) ?? [],
    warnings: (d.warnings as string[] | undefined) ?? [],
  }
  if (d.diseaseId !== undefined) draft.diseaseId = d.diseaseId as string
  if (d.disease !== undefined) draft.disease = d.disease as ScenarioPlanDraft['disease']
  if (d.clarifications !== undefined) draft.clarifications = d.clarifications as string[]

  return { ok: true, draft }
}
