import { describe, expect, it } from 'vitest'
import { runScenario } from './run'
import { REGIONS, DEFAULT_MOBILITY } from './regions'
import { SIM_DISEASES } from './diseases'
import type { ScenarioConfig, SimulationEvent } from './types'

const PAKISTAN_IDS = ['lahore', 'karachi', 'islamabad', 'peshawar', 'quetta']
const ALL_IDS = REGIONS.map((r) => r.id)

function baseConfig(overrides: Partial<ScenarioConfig> = {}): ScenarioConfig {
  return {
    disease: SIM_DISEASES.find((d) => d.id === 'influenza')!,
    regionIds: [...PAKISTAN_IDS],
    durationDays: 120,
    initialInfectious: { lahore: 50 },
    mobility: DEFAULT_MOBILITY,
    events: [],
    interventions: [],
    ...overrides,
  }
}

describe('runScenario — SEIR', () => {
  it('produces durationDays+1 snapshots', () => {
    const run = runScenario(baseConfig())
    expect(run.days).toHaveLength(121)
    expect(run.days[0]!.day).toBe(0)
    expect(run.days[120]!.day).toBe(120)
  })

  it('seeds initial infections only in the origin region', () => {
    const run = runScenario(baseConfig())
    const d0 = run.days[0]!.regions
    expect(d0['lahore']!.infectious).toBe(50)
    expect(d0['karachi']!.infectious).toBe(0)
  })

  it('spreads to connected regions via mobility', () => {
    const run = runScenario(baseConfig({ regionIds: [...ALL_IDS], durationDays: 200 }))
    const karachi = run.days.map((d) => d.regions['karachi']!.infectious)
    expect(Math.max(...karachi)).toBeGreaterThan(0)
  })

  it('compartment totals never exceed regional population', () => {
    const run = runScenario(baseConfig())
    for (const day of run.days) {
      for (const [rid, st] of Object.entries(day.regions)) {
        const region = REGIONS.find((r) => r.id === rid)!
        const total = st.susceptible + st.exposed + st.infectious + st.recovered
        expect(total).toBeLessThanOrEqual(region.population + 2) // rounding slack
      }
    }
  })

  it('vaccination intervention reduces total infections', () => {
    const baseline = runScenario(baseConfig())
    const vaccinated = runScenario(
      baseConfig({
        interventions: [
          {
            id: 'iv1',
            name: 'Vaccination',
            regionIds: [],
            startDay: 0,
            effects: { vaccinationCoverage: 0.6 },
          },
        ],
      }),
    )
    const lastB = baseline.days.at(-1)!.totals.cumulativeInfections
    const lastV = vaccinated.days.at(-1)!.totals.cumulativeInfections
    expect(lastV).toBeLessThan(lastB)
  })

  it('isolation intervention slows transmission', () => {
    const baseline = runScenario(baseConfig())
    const isolated = runScenario(
      baseConfig({
        interventions: [
          {
            id: 'iv1',
            name: 'Isolation',
            regionIds: [],
            startDay: 0,
            effects: { isolationRate: 0.5 },
          },
        ],
      }),
    )
    const peakB = Math.max(...baseline.days.map((d) => d.totals.infectious))
    const peakI = Math.max(...isolated.days.map((d) => d.totals.infectious))
    expect(peakI).toBeLessThan(peakB)
  })

  it('closure event reduces spread', () => {
    const baseline = runScenario(baseConfig())
    const closed = runScenario(
      baseConfig({
        events: [
          {
            id: 'ev1',
            name: 'Lockdown',
            category: 'closure',
            description: 'test',
            regionIds: [],
            startDay: 0,
            durationDays: 60,
            effects: { contactMultiplier: 0.5, mobilityMultiplier: 0.3 },
            origin: 'user',
            requiresReview: false,
            assumptions: [],
          } satisfies SimulationEvent,
        ],
      }),
    )
    const totalB = baseline.days.at(-1)!.totals.cumulativeInfections
    const totalC = closed.days.at(-1)!.totals.cumulativeInfections
    expect(totalC).toBeLessThan(totalB)
  })

  it('disease-introduction event adds infections at its startDay', () => {
    const run = runScenario(
      baseConfig({
        initialInfectious: {},
        events: [
          {
            id: 'ev1',
            name: 'New introduction',
            category: 'disease-introduction',
            description: 'test',
            regionIds: ['karachi'],
            startDay: 10,
            effects: { initialInfectious: 100 },
            origin: 'user',
            requiresReview: false,
            assumptions: [],
          } satisfies SimulationEvent,
        ],
      }),
    )
    expect(run.days[10]!.regions['karachi']!.infectious).toBeGreaterThanOrEqual(100)
    expect(run.days[10]!.log.some((l) => l.includes('New introduction'))).toBe(true)
  })

  it('vaccination campaign event moves susceptibles to recovered over time', () => {
    const run = runScenario(
      baseConfig({
        initialInfectious: { lahore: 50 },
        events: [
          {
            id: 'ev1',
            name: 'Vaccination campaign',
            category: 'vaccination-campaign',
            description: 'test',
            regionIds: ['lahore'],
            startDay: 5,
            durationDays: 20,
            effects: { vaccinationFraction: 0.5 },
            origin: 'user',
            requiresReview: false,
            assumptions: [],
          } satisfies SimulationEvent,
        ],
      }),
    )
    const lahoreDay5 = run.days[5]!.regions['lahore']!
    const lahoreDay30 = run.days[30]!.regions['lahore']!
    // Campaign finished by day 25; recovered should reflect immunised S plus natural recoveries.
    expect(lahoreDay30.recovered).toBeGreaterThan(lahoreDay5.recovered)
    expect(lahoreDay5.modifiers.vaccinationCampaignActive).toBe(true)
    expect(run.days[30]!.regions['lahore']!.modifiers.vaccinationCampaignActive).toBe(false)
  })

  it('reports R0 estimate for SEIR diseases', () => {
    const run = runScenario(baseConfig())
    expect(run.initialReproductionEstimate).not.toBeNull()
    expect(run.initialReproductionEstimate!).toBeCloseTo(
      run.disease.beta / run.disease.gamma,
      5,
    )
  })
})

describe('runScenario — vector-host (dengue)', () => {
  it('runs and produces infectious vectors', () => {
    const dengue = SIM_DISEASES.find((d) => d.id === 'dengue')!
    const run = runScenario(
      baseConfig({
        disease: dengue,
        regionIds: ['karachi', 'hyderabad', 'sukkur'],
        initialInfectious: { karachi: 30 },
        durationDays: 200,
      }),
    )
    const vectors = run.days.map((d) => d.regions['karachi']!.infectiousVectors ?? 0)
    expect(Math.max(...vectors)).toBeGreaterThan(0)
    const totalI = run.days.at(-1)!.totals.infectious
    expect(totalI).toBeGreaterThanOrEqual(0)
    // R0 estimate is not claimed for vector-host.
    expect(run.initialReproductionEstimate).toBeNull()
  })
})

describe('validateScenario', () => {
  it('rejects unknown regions', () => {
    expect(() =>
      runScenario(baseConfig({ regionIds: ['atlantis'] })),
    ).toThrow('Unknown region')
  })

  it('rejects out-of-range event days', () => {
    expect(() =>
      runScenario(
        baseConfig({
          events: [
            {
              id: 'e', name: 'x', category: 'custom', description: '',
              regionIds: [], startDay: 9999,
              effects: {}, origin: 'user', requiresReview: false, assumptions: [],
            } satisfies SimulationEvent,
          ],
        }),
      ),
    ).toThrow('startDay out of range')
  })

  it('rejects impossible initial conditions', () => {
    expect(() =>
      runScenario(baseConfig({ initialInfectious: { lahore: 999_999_999 } })),
    ).toThrow('out of range')
  })
})
