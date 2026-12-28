import { describe, expect, it } from 'vitest'
import { isPolicyActiveAt, isPolicyActiveOnDay, combinePolicyEffects, weekdayOf } from './policies'
import { runScenario } from './run'
import { getSimDisease } from './diseases'
import type { PreventionPolicy, ScenarioConfig } from './types'

const basePolicy = (over: Partial<PreventionPolicy> = {}): PreventionPolicy => ({
  id: 'p1',
  name: 'Test policy',
  description: '',
  category: 'closure',
  target: 'commercial-stores',
  regionIds: ['lahore'],
  startDay: 0,
  schedule: {},
  effects: { contactMultiplier: 0.5 },
  compliance: 1,
  priority: 0,
  enabled: true,
  origin: 'user',
  ...over,
})

const baseConfig = (over: Partial<ScenarioConfig> = {}): ScenarioConfig => ({
  disease: getSimDisease('influenza')!,
  regionIds: ['lahore', 'karachi'],
  durationDays: 30,
  initialInfectious: { lahore: 100 },
  initialExposed: {},
  mobility: [{ a: 'lahore', b: 'karachi', mixing: 0.01 }],
  events: [],
  interventions: [],
  policies: [],
  startWeekday: 1, // Monday
  ...over,
})

describe('policy schedules', () => {
  it('weekdayOf maps day index to weekday', () => {
    expect(weekdayOf(0, 1)).toBe(1) // Mon
    expect(weekdayOf(4, 1)).toBe(5) // Fri
    expect(weekdayOf(5, 1)).toBe(6) // Sat
    expect(weekdayOf(6, 1)).toBe(0) // Sun
  })

  it('daily all-day policy is active every hour in window', () => {
    const p = basePolicy({ schedule: { startHour: 0, endHour: 24 } })
    for (let h = 0; h < 24; h++) expect(isPolicyActiveAt(p, 3, h, 1)).toBe(true)
  })

  it('overnight window 21:00-06:00 wraps midnight', () => {
    const p = basePolicy({ schedule: { startHour: 21, endHour: 6 } })
    expect(isPolicyActiveAt(p, 0, 21, 1)).toBe(true)
    expect(isPolicyActiveAt(p, 0, 23, 1)).toBe(true)
    expect(isPolicyActiveAt(p, 0, 0, 1)).toBe(true)
    expect(isPolicyActiveAt(p, 0, 5, 1)).toBe(true)
    expect(isPolicyActiveAt(p, 0, 6, 1)).toBe(false)
    expect(isPolicyActiveAt(p, 0, 12, 1)).toBe(false)
    expect(isPolicyActiveAt(p, 0, 20, 1)).toBe(false)
  })

  it('Friday-only policy active only on Fridays', () => {
    const p = basePolicy({ schedule: { daysOfWeek: [5] } })
    // day 4 with Monday start = Friday
    expect(isPolicyActiveOnDay(p, 4, 1)).toBe(true)
    expect(isPolicyActiveOnDay(p, 3, 1)).toBe(false) // Thursday
    expect(isPolicyActiveOnDay(p, 5, 1)).toBe(false) // Saturday
  })

  it('respects startDay/endDay window', () => {
    const p = basePolicy({ startDay: 5, endDay: 10 })
    expect(isPolicyActiveAt(p, 4, 12, 1)).toBe(false)
    expect(isPolicyActiveAt(p, 5, 12, 1)).toBe(true)
    expect(isPolicyActiveAt(p, 9, 12, 1)).toBe(true)
    expect(isPolicyActiveAt(p, 10, 12, 1)).toBe(false)
  })

  it('disabled policy never active', () => {
    const p = basePolicy({ enabled: false })
    expect(isPolicyActiveAt(p, 0, 12, 1)).toBe(false)
  })
})

describe('policy effect combination', () => {
  it('single policy scales contact multiplier by compliance', () => {
    const p = basePolicy({ effects: { contactMultiplier: 0.5 }, compliance: 0.8 })
    const fx = combinePolicyEffects([p], 'lahore', 0, 12, 1)
    // prevented = 0.8 * (1-0.5) = 0.4 → multiplier 0.6
    expect(fx.contactMultiplier).toBeCloseTo(0.6, 5)
  })

  it('overlapping policies add prevented fractions', () => {
    const a = basePolicy({ id: 'a', effects: { contactMultiplier: 0.5 }, compliance: 1 })
    const b = basePolicy({ id: 'b', effects: { contactMultiplier: 0.5 }, compliance: 1 })
    const fx = combinePolicyEffects([a, b], 'lahore', 0, 12, 1)
    // two 50% reductions at full compliance → 100% prevented, floored at MIN_MULTIPLIER
    expect(fx.contactMultiplier).toBeCloseTo(0.02, 5)
  })

  it('region scoping respected', () => {
    const p = basePolicy({ regionIds: ['karachi'] })
    const lahore = combinePolicyEffects([p], 'lahore', 0, 12, 1)
    const karachi = combinePolicyEffects([p], 'karachi', 0, 12, 1)
    expect(lahore.contactMultiplier).toBe(1)
    expect(karachi.contactMultiplier).toBeLessThan(1)
  })
})

describe('engine with policies', () => {
  it('overnight policy changes results only during active hours', () => {
    const overnight = basePolicy({
      id: 'night',
      schedule: { startHour: 21, endHour: 6 },
      effects: { contactMultiplier: 0.3 },
      compliance: 1,
    })
    const none = runScenario(baseConfig())
    const withPolicy = runScenario(baseConfig({ policies: [overnight] }))
    // Policy reduces transmission → fewer cumulative infections
    const cumNone = none.days[none.days.length - 1]!.totals.cumulativeInfections
    const cumPol = withPolicy.days[withPolicy.days.length - 1]!.totals.cumulativeInfections
    expect(cumPol).toBeLessThan(cumNone)
  })

  it('Friday-only closure affects fewer hours than daily closure', () => {
    const friday = basePolicy({
      id: 'fri', schedule: { daysOfWeek: [5] },
      effects: { contactMultiplier: 0.3 }, compliance: 1,
    })
    const daily = basePolicy({
      id: 'daily', schedule: { startHour: 0, endHour: 24 },
      effects: { contactMultiplier: 0.3 }, compliance: 1,
    })
    const rFri = runScenario(baseConfig({ policies: [friday] }))
    const rDaily = runScenario(baseConfig({ policies: [daily] }))
    const rNone = runScenario(baseConfig())
    const cum = (r: typeof rNone) => r.days[r.days.length - 1]!.totals.cumulativeInfections
    expect(cum(rFri)).toBeLessThan(cum(rNone))
    expect(cum(rDaily)).toBeLessThan(cum(rFri))
  })

  it('policy scoped to karachi does not affect lahore directly', () => {
    const karachiOnly = basePolicy({
      id: 'k', regionIds: ['karachi'],
      effects: { contactMultiplier: 0.1 }, compliance: 1,
    })
    const r = runScenario(baseConfig({ policies: [karachiOnly] }))
    const lahoreDay10 = r.days[10]!.regions['lahore']!
    const karachiDay10 = r.days[10]!.regions['karachi']!
    expect(lahoreDay10.modifiers.policyActiveFraction).toBe(0)
    expect(karachiDay10.modifiers.policyActiveFraction).toBe(1)
  })

  it('vaccination policy moves susceptibles over campaign days', () => {
    const vac = basePolicy({
      id: 'vac', target: 'eligible-population', category: 'vaccination',
      effects: { vaccinationDailyCapacity: 10000, vaccinationCoverageTarget: 0.5 },
      compliance: 1,
    })
    const r = runScenario(baseConfig({ policies: [vac], durationDays: 20 }))
    const last = r.days[r.days.length - 1]!.regions['lahore']!
    // 10k/day for up to 50% of 13M = 6.5M; over 20 days → 200k moved
    expect(last.recovered).toBeGreaterThan(100000)
  })

  it('expired policy stops affecting the simulation', () => {
    const short = basePolicy({
      id: 'short', startDay: 0, endDay: 5,
      effects: { contactMultiplier: 0.2 }, compliance: 1,
    })
    const r = runScenario(baseConfig({ policies: [short], durationDays: 30 }))
    const day3 = r.days[3]!.regions['lahore']!
    const day20 = r.days[20]!.regions['lahore']!
    expect(day3.modifiers.policyActiveFraction).toBe(1)
    expect(day20.modifiers.policyActiveFraction).toBe(0)
  })

  it('deterministic: same config produces identical output', () => {
    const p = basePolicy({ schedule: { startHour: 21, endHour: 6 } })
    const a = runScenario(baseConfig({ policies: [p] }))
    const b = runScenario(baseConfig({ policies: [p] }))
    expect(JSON.stringify(a.days)).toBe(JSON.stringify(b.days))
  })
})
