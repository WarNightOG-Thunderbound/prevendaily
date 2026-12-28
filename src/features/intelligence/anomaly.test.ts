import { describe, expect, it } from 'vitest'
import { detectSignals } from './anomaly'
import type { DiseaseObservation } from '../../types/models'

function obs(partial: Partial<DiseaseObservation>): DiseaseObservation {
  return {
    id: Math.random().toString(36).slice(2),
    sourceId: 'src',
    disease: 'Test disease',
    indicator: 'cases',
    value: 10,
    country: 'Testland',
    latitude: null,
    longitude: null,
    observationDate: '2026-01-01',
    publicationDate: '2026-01-02',
    reportingPeriod: '2026-01',
    dataStatus: 'confirmed',
    sourceQuality: 'official',
    isDemonstrationData: true,
    createdAt: '2026-01-02T00:00:00Z',
    ...partial,
  }
}

function series(disease: string, country: string, values: number[], prefix = 'p') {
  return values.map((v, i) =>
    obs({
      disease,
      country,
      value: v,
      reportingPeriod: `${prefix}-${i + 1}`,
      observationDate: `2026-0${(i % 9) + 1}-15`,
    }),
  )
}

describe('detectSignals', () => {
  it('flags a group whose latest period is >= 2x baseline mean', () => {
    const data = [
      ...series('Dengue', 'Brazil', [10, 12, 11, 30]),
      ...series('Flu', 'Portugal', [50, 55, 52, 8]), // no flag: latest drops
    ]
    const signals = detectSignals(data)
    expect(signals).toHaveLength(1)
    expect(signals[0]!.disease).toBe('Dengue')
    expect(signals[0]!.ratio).toBeGreaterThanOrEqual(2)
  })

  it('does not flag without enough baseline periods', () => {
    const data = series('X', 'Y', [5, 5, 100]) // only 2 baselines < 3 required
    expect(detectSignals(data)).toHaveLength(0)
  })

  it('ignores non-cases indicators', () => {
    const data = series('X', 'Y', [5, 5, 5, 500]).map((o) => ({
      ...o,
      indicator: 'consultation-rate',
    }))
    expect(detectSignals(data)).toHaveLength(0)
  })

  it('respects minAbsoluteValue threshold', () => {
    const data = series('X', 'Y', [1, 1, 1, 3]) // ratio 3 but latest < 10
    expect(detectSignals(data)).toHaveLength(0)
  })

  it('groups independently per disease+country', () => {
    const data = [
      ...series('A', 'C1', [10, 10, 10, 30]),
      ...series('B', 'C1', [20, 20, 20, 21]),
      ...series('A', 'C2', [10, 10, 10, 10]),
    ]
    const signals = detectSignals(data)
    expect(signals).toHaveLength(1)
    expect(signals[0]!.country).toBe('C1')
    expect(signals[0]!.disease).toBe('A')
  })

  it('sorts results by ratio descending', () => {
    const data = [
      ...series('A', 'C', [10, 10, 10, 25]), // ratio 2.5
      ...series('B', 'C', [10, 10, 10, 50]), // ratio 5
    ]
    const signals = detectSignals(data)
    expect(signals[0]!.disease).toBe('B')
  })
})
