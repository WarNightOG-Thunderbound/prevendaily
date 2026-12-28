import type { PolicyEffects, PreventionPolicy } from './types'

/**
 * Policy schedule evaluation and effect combination.
 *
 * TIME MODEL: the engine steps hourly. A policy is active during a given
 * (day, hour) when ALL of these hold:
 *   - policy.enabled
 *   - day >= startDay and (endDay === undefined or day < endDay)
 *   - the day's weekday is in schedule.daysOfWeek (empty = every day)
 *   - hour is inside the schedule window. Windows with endHour <= startHour
 *     wrap midnight (e.g. 21:00–06:00 overnight).
 *
 * OVERLAP RULE (documented): when multiple policies affect the same
 * channel for the same region/hour, each policy contributes an
 * "effective adherence" a_i = compliance_i * (1 - multiplier_i) — the
 * fraction of contacts actually prevented. The combined multiplier is
 *   M = 1 - Σ a_i   (linear-additive prevention),
 * floored at MIN_MULTIPLIER so policies can approach but never fully
 * eliminate transmission unless a single policy sets multiplier = 0.
 * This is a simple, explainable rule — not a calibrated behavioural model.
 */

export const HOURS_PER_DAY = 24
export const MIN_MULTIPLIER = 0.02

export function weekdayOf(day: number, startWeekday: number): number {
  return (((startWeekday + day) % 7) + 7) % 7
}

function hourInWindow(hour: number, startHour: number, endHour: number): boolean {
  const s = ((startHour % 24) + 24) % 24
  const e = ((endHour % 24) + 24) % 24
  if (e === s) return true // zero-length treated as all-day guard
  if (e > s) return hour >= s && hour < e
  // overnight window: hour >= s OR hour < e
  return hour >= s || hour < e
}

export function isPolicyActiveAt(
  policy: PreventionPolicy,
  day: number,
  hour: number,
  startWeekday: number,
): boolean {
  if (!policy.enabled) return false
  if (day < policy.startDay) return false
  if (policy.endDay !== undefined && day >= policy.endDay) return false
  const dow = weekdayOf(day, startWeekday)
  const days = policy.schedule.daysOfWeek
  if (days && days.length > 0 && !days.includes(dow)) return false
  const s = policy.schedule.startHour ?? 0
  const e = policy.schedule.endHour ?? HOURS_PER_DAY
  if (e === HOURS_PER_DAY && s === 0) return true
  return hourInWindow(hour, s, e)
}

/** True if the policy is active for at least one hour of `day`. */
export function isPolicyActiveOnDay(
  policy: PreventionPolicy,
  day: number,
  startWeekday: number,
): boolean {
  for (let h = 0; h < HOURS_PER_DAY; h++) {
    if (isPolicyActiveAt(policy, day, h, startWeekday)) return true
  }
  return false
}

export interface PolicyChannelEffects {
  contactMultiplier: number
  mobilityMultiplier: number
  vectorCapacityMultiplier: number
  isolationRate: number
}

const NEUTRAL: PolicyChannelEffects = {
  contactMultiplier: 1,
  mobilityMultiplier: 1,
  vectorCapacityMultiplier: 1,
  isolationRate: 0,
}

/**
 * Combine all active policies for a region at (day, hour) into channel
 * multipliers. `getEffect` extracts the channel multiplier from a policy's
 * effects (absent = neutral 1 for multipliers, 0 for isolationRate).
 */
export function combinePolicyEffects(
  policies: PreventionPolicy[],
  regionId: string,
  day: number,
  hour: number,
  startWeekday: number,
): PolicyChannelEffects {
  const active = policies
    .filter(
      (p) =>
        p.enabled &&
        (p.regionIds.length === 0 || p.regionIds.includes(regionId)) &&
        isPolicyActiveAt(p, day, hour, startWeekday),
    )
    .sort((a, b) => a.priority - b.priority)

  const pick = (key: keyof PolicyEffects): { m: number; c: number }[] =>
    active
      .map((p) => ({ m: p.effects[key] ?? (key === 'isolationRate' ? 0 : 1), c: p.compliance }))
      .filter((x) => x.m !== 1 || key === 'isolationRate')

  const contact = pick('contactMultiplier')
  const mobility = pick('mobilityMultiplier')
  const vector = pick('vectorCapacityMultiplier')
  const isolation = pick('isolationRate')

  // isolationRate combines additively (capped at 0.95 by caller).
  const isoPrevented = isolation.reduce((s, p) => s + p.c * p.m, 0)

  return {
    contactMultiplier: contact.length ? Math.max(MIN_MULTIPLIER, 1 - contact.reduce((s, p) => s + p.c * (1 - p.m), 0)) : NEUTRAL.contactMultiplier,
    mobilityMultiplier: mobility.length ? Math.max(MIN_MULTIPLIER, 1 - mobility.reduce((s, p) => s + p.c * (1 - p.m), 0)) : NEUTRAL.mobilityMultiplier,
    vectorCapacityMultiplier: vector.length ? Math.max(MIN_MULTIPLIER, 1 - vector.reduce((s, p) => s + p.c * (1 - p.m), 0)) : NEUTRAL.vectorCapacityMultiplier,
    isolationRate: Math.min(0.95, isoPrevented),
  }
}

/** Policies active at (day,hour) in scope for region — for UI badges. */
export function activePolicyNames(
  policies: PreventionPolicy[],
  regionId: string,
  day: number,
  hour: number,
  startWeekday: number,
): string[] {
  return policies
    .filter(
      (p) =>
        p.enabled &&
        (p.regionIds.length === 0 || p.regionIds.includes(regionId)) &&
        isPolicyActiveAt(p, day, hour, startWeekday),
    )
    .map((p) => p.name)
}

export { NEUTRAL as NEUTRAL_POLICY_EFFECTS }
