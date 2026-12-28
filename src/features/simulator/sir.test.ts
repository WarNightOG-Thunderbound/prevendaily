import { describe, expect, it } from 'vitest'
import { effectiveBeta, runSimulation, validateConfig } from './sir'
import { NO_INTERVENTIONS } from '../../types/models'
import type { SimulationConfig } from '../../types/models'

function baseConfig(overrides: Partial<SimulationConfig> = {}): SimulationConfig {
  return {
    diseaseId: 'test',
    scenarioName: 'Test',
    population: 10_000,
    initialInfected: 10,
    durationDays: 120,
    beta: 0.5,
    gamma: 0.2,
    sigma: 0.3,
    interventions: { ...NO_INTERVENTIONS },
    ...overrides,
  }
}

describe('validateConfig', () => {
  it('accepts a valid config', () => {
    expect(validateConfig(baseConfig())).toEqual([])
  })

  it('rejects non-positive population', () => {
    expect(validateConfig(baseConfig({ population: 0 }))).toContain(
      'population must be > 0',
    )
  })

  it('rejects initialInfected exceeding population', () => {
    expect(validateConfig(baseConfig({ initialInfected: 20_000 }))).toContain(
      'initialInfected cannot exceed population',
    )
  })

  it('rejects out-of-range intervention values', () => {
    const cfg = baseConfig({
      interventions: { ...NO_INTERVENTIONS, vaccinationCoverage: 1.5 },
    })
    expect(validateConfig(cfg)).toContain('vaccinationCoverage must be between 0 and 1')
  })
})

describe('runSimulation', () => {
  it('produces a full daily series of length durationDays + 1', () => {
    const res = runSimulation(baseConfig({ durationDays: 60 }))
    expect(res.series).toHaveLength(61)
    expect(res.series[0]!.day).toBe(0)
    expect(res.series[60]!.day).toBe(60)
  })

  it('compartments sum to population on every day', () => {
    const res = runSimulation(baseConfig())
    for (const d of res.series) {
      expect(d.susceptible + d.exposed + d.infectious + d.recovered).toBe(10_000)
    }
  })

  it('produces an epidemic when R0 > 1 and dies out quickly when R0 < 1', () => {
    const epidemic = runSimulation(baseConfig({ beta: 0.5, gamma: 0.2 })) // R0 = 2.5
    const controlled = runSimulation(baseConfig({ beta: 0.1, gamma: 0.2 })) // R0 = 0.5
    expect(epidemic.totalInfected).toBeGreaterThan(controlled.totalInfected)
  })

  it('vaccination reduces total infections', () => {
    const unvaccinated = runSimulation(baseConfig())
    const vaccinated = runSimulation(
      baseConfig({
        interventions: { ...NO_INTERVENTIONS, vaccinationCoverage: 0.6 },
      }),
    )
    expect(vaccinated.totalInfected).toBeLessThan(unvaccinated.totalInfected)
    expect(vaccinated.attackRate).toBeLessThan(unvaccinated.attackRate)
    expect(vaccinated.hasInterventions).toBe(true)
  })

  it('distancing reduces peak prevalence', () => {
    const baseline = runSimulation(baseConfig())
    const distanced = runSimulation(
      baseConfig({
        interventions: { ...NO_INTERVENTIONS, distancingMultiplier: 0.5 },
      }),
    )
    expect(distanced.peakInfectious).toBeLessThanOrEqual(baseline.peakInfectious)
  })

  it('reports a plausible peak day within the simulation', () => {
    const res = runSimulation(baseConfig())
    expect(res.peakDay).toBeGreaterThan(0)
    expect(res.peakDay).toBeLessThanOrEqual(120)
    expect(res.basicReproductionNumber).toBeCloseTo(2.5)
  })

  it('throws on invalid config', () => {
    expect(() => runSimulation(baseConfig({ beta: -1 }))).toThrow('Invalid simulation config')
  })
})

describe('effectiveBeta', () => {
  it('scales beta by contact and distancing multipliers', () => {
    const cfg = baseConfig({
      beta: 1,
      interventions: {
        ...NO_INTERVENTIONS,
        contactMultiplier: 0.5,
        distancingMultiplier: 0.5,
      },
    })
    expect(effectiveBeta(cfg)).toBeCloseTo(0.25)
  })

  it('reduces beta by isolation rate', () => {
    const cfg = baseConfig({
      beta: 1,
      interventions: { ...NO_INTERVENTIONS, isolationRate: 0.3 },
    })
    expect(effectiveBeta(cfg)).toBeCloseTo(0.7)
  })
})
