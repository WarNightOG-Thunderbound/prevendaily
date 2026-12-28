import { describe, expect, it } from 'vitest'
import { validateEventDraft } from './validate'
import { interpretLocally } from './localInterpreter'
import type { EventContext } from './types'

const ctx = {
  availableRegionIds: ['lahore', 'karachi', 'islamabad'],
  durationDays: 160,
}

const eventCtx: EventContext = { ...ctx, existingDiseaseIds: [] }

describe('validateEventDraft', () => {
  it('accepts a well-formed draft', () => {
    const res = validateEventDraft(
      {
        name: 'Flood event',
        category: 'environmental',
        description: 'test',
        regionIds: ['lahore'],
        startDay: 10,
        durationDays: 30,
        effects: { vectorCapacityMultiplier: 2 },
        assumptions: ['assumption'],
        fictional: true,
      },
      ctx,
    )
    expect(res.ok).toBe(true)
  })

  it('rejects unknown regions', () => {
    const res = validateEventDraft(
      {
        name: 'x', category: 'custom', description: 'x',
        regionIds: ['atlantis'], startDay: 0, effects: {}, fictional: true,
      },
      ctx,
    )
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.join()).toContain('atlantis')
  })

  it('rejects out-of-range startDay', () => {
    const res = validateEventDraft(
      {
        name: 'x', category: 'custom', description: 'x',
        regionIds: [], startDay: 9999, effects: {}, fictional: true,
      },
      ctx,
    )
    expect(res.ok).toBe(false)
  })

  it('rejects unknown effect keys', () => {
    const res = validateEventDraft(
      {
        name: 'x', category: 'custom', description: 'x',
        regionIds: [], startDay: 0,
        effects: { hackThePlanet: 1 }, fictional: true,
      },
      ctx,
    )
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.join()).toContain('hackThePlanet')
  })

  it('rejects non-object input', () => {
    expect(validateEventDraft('nope', ctx).ok).toBe(false)
    expect(validateEventDraft(null, ctx).ok).toBe(false)
  })
})

describe('interpretLocally', () => {
  it('maps vaccination prompts to vaccination-campaign', () => {
    const d = interpretLocally('Start a vaccination campaign in Lahore', eventCtx)
    expect(d.category).toBe('vaccination-campaign')
    expect(d.regionIds).toContain('lahore')
    expect(d.effects.vaccinationFraction).toBeGreaterThan(0)
  })

  it('maps flood prompts to environmental vector event', () => {
    const d = interpretLocally('Create a flood event that increases mosquito breeding in Karachi', eventCtx)
    expect(d.category).toBe('environmental')
    expect(d.effects.vectorCapacityMultiplier).toBeGreaterThan(1)
    expect(d.regionIds).toContain('karachi')
  })

  it('maps disease prompts to disease-introduction with proposedDisease', () => {
    const d = interpretLocally('Create a new respiratory disease originating in Islamabad with moderate transmission', eventCtx)
    expect(d.category).toBe('disease-introduction')
    expect(d.proposedDisease?.modelType).toBe('seir')
    expect(d.regionIds).toContain('islamabad')
  })

  it('falls back to custom for unclassifiable prompts', () => {
    const d = interpretLocally('xyzzy frobnicate', eventCtx)
    expect(d.category).toBe('custom')
  })
})
