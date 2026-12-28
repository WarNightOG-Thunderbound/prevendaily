import { REGIONS } from '../../features/simulator/engine/regions'
import { SIM_DISEASES } from '../../features/simulator/engine/diseases'
import type { PolicyTarget, PreventionPolicy } from '../../features/simulator/engine/types'
import type { ScenarioPlanDraft } from './plannerTypes'

/**
 * Offline scenario planner — fallback when the AI backend is unavailable.
 *
 * This is NOT AI. Keyword/template matching produces a plausible scenario
 * draft so the product remains demonstrable. Always labelled
 * 'offline-template' in the UI and never presented as AI output.
 */

function findRegions(text: string, available: string[]): string[] {
  const lower = text.toLowerCase()
  const found = REGIONS.filter((r) => lower.includes(r.name.toLowerCase())).map((r) => r.id)
  if (/\b(all|countrywide|nationwide|everywhere|global|pakistan)\b/.test(lower)) {
    return available.filter((id) => REGIONS.find((r) => r.id === id)?.country === 'Pakistan')
  }
  return found.filter((id) => available.includes(id))
}

function detectDisease(text: string): { diseaseId?: string; custom?: ScenarioPlanDraft['disease']; note?: string } {
  const lower = text.toLowerCase()
  for (const d of SIM_DISEASES) {
    const key = d.id
    if (lower.includes(key) || lower.includes(d.name.toLowerCase().split(' ')[0]!)) {
      return { diseaseId: key }
    }
  }
  // "new/fictitious/fictional disease" or unrecognised pathogen
  if (/disease|virus|pathogen|outbreak|flu|influenza/.test(lower)) {
    const transmissibility = /highly|very transmissible|severe/.test(lower) ? 1.5
      : /moderate/.test(lower) ? 1.0 : /mild|low/.test(lower) ? 0.6 : 0.9
    const nameMatch = lower.match(/(?:new|fictional|fictitious|novel)?\s*([a-z][a-z-]*)\s+(?:disease|virus|pathogen|outbreak)/)
    const rawName = nameMatch?.[1] ?? 'novel'
    const nice = rawName.charAt(0).toUpperCase() + rawName.slice(1)
    return {
      custom: {
        id: `custom-${Date.now()}`,
        name: /novel|disease|virus|pathogen|outbreak/.test(rawName) ? 'Novel pathogen' : `${nice} virus`,
        pathogenCategory: 'Unspecified (fictional)',
        modelType: 'seir',
        beta: 0.5 * transmissibility,
        sigma: 1 / 5,
        gamma: 1 / 7,
        limitations: [
          'Template-generated parameters — illustrative only, not evidence-based.',
          'SEIR mean-field model; no strain structure or immunity dynamics.',
        ],
      },
      note: `Interpreted "${rawName}" as a fictional ${nice} virus with ${transmissibility}x baseline transmissibility.`,
    }
  }
  return { diseaseId: 'influenza' }
}

function extractDuration(text: string): number {
  const m = text.match(/(\d{1,3})\s*(?:day|days|d\b)/)
  if (m) {
    const n = Number(m[1])
    if (n >= 7 && n <= 730) return n
  }
  return 90
}

function extractInfectious(text: string): number {
  const m = text.match(/(\d+)\s*(?:initial\s+)?(?:infectious|cases|infected|people)/)
  return m ? Math.min(Number(m[1]), 100000) : 50
}

interface PolicySpec {
  target: PolicyTarget
  name: string
  description: string
  effects: PreventionPolicy['effects']
  schedule?: PreventionPolicy['schedule']
  startDay?: number
  endDay?: number
  compliance?: number
}

function detectPolicies(text: string, regions: string[]): PreventionPolicy[] {
  const specs: PolicySpec[] = []
  const scope = regions.length ? regions : []

  // Friday school closure
  if (/friday|fri\b/.test(text) && /school/.test(text)) {
    specs.push({
      target: 'schools',
      name: 'Friday school closure',
      description: 'Schools closed every Friday (offline-template interpretation).',
      effects: { contactMultiplier: 0.4 },
      schedule: { daysOfWeek: [5], startHour: 0, endHour: 24 },
      compliance: 0.9,
    })
  } else if (/school/.test(text) && /clos|shut/.test(text)) {
    specs.push({
      target: 'schools',
      name: 'School closure',
      description: 'Schools closed (offline-template interpretation).',
      effects: { contactMultiplier: 0.4 },
      schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
      compliance: 0.9,
    })
  }

  // Commercial stores with hours (e.g. "9 PM to 6 AM", "9pm-6am")
  if (/store|shop|market|commercial|retail/.test(text)) {
    let sh = 21, eh = 6
    const hm = text.match(/(\d{1,2})\s*(?:pm|am|:00)?\s*(?:to|until|–|-|—)\s*(\d{1,2})\s*(pm|am)?/)
    if (hm) {
      let h1 = Number(hm[1]) % 24
      if (/pm/.test(hm[0].split(/to|until|–|-|—/)[0] ?? '') && h1 < 12) h1 += 12
      let h2 = Number(hm[2]) % 24
      const suffix = hm[3] ?? (h2 <= 6 ? 'am' : 'pm')
      if (suffix === 'pm' && h2 < 12) h2 += 12
      if (suffix === 'am' && h2 === 12) h2 = 0
      sh = h1; eh = h2
    }
    specs.push({
      target: 'commercial-stores',
      name: 'Commercial store hour restrictions',
      description: `Stores restricted ${sh}:00–${eh}:00 daily (offline-template interpretation).`,
      effects: { contactMultiplier: 0.6 },
      schedule: { daysOfWeek: [], startHour: sh, endHour: eh },
      compliance: 0.85,
    })
  }

  // Public transport capacity
  if (/transport|bus|metro|train|commut/.test(text)) {
    const pct = text.match(/(\d{1,3})\s*%/)
    const cap = pct ? Math.min(100, Math.max(10, Number(pct[1]))) / 100 : 0.7
    specs.push({
      target: 'public-transport',
      name: 'Public transport capacity limit',
      description: `Transport capacity reduced to ~${Math.round(cap * 100)}% (offline-template interpretation).`,
      effects: { contactMultiplier: cap, mobilityMultiplier: cap },
      schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
      compliance: 0.9,
    })
  }

  // Vaccination
  if (/vaccin|immuni[sz]/.test(text)) {
    specs.push({
      target: 'eligible-population',
      name: 'Vaccination campaign',
      description: 'Mass vaccination campaign (offline-template interpretation).',
      effects: { vaccinationDailyCapacity: 20000, vaccinationCoverageTarget: 0.6 },
      schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
      compliance: 0.9,
    })
  }

  // Vector control
  if (/mosquito|vector|dengue|fog|larvicid/.test(text)) {
    specs.push({
      target: 'mosquito-vectors',
      name: 'Vector control campaign',
      description: 'Mosquito control measures (offline-template interpretation).',
      effects: { vectorCapacityMultiplier: 0.5 },
      schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
      compliance: 0.8,
    })
  }

  // Lockdown / curfew / general distancing
  if (/lockdown|curfew|distanc|gathering|isolation|mask|quarantine/.test(text)) {
    const isolation = /isolation|isolate/.test(text) ? 0.3 : undefined
    specs.push({
      target: 'general-population',
      name: /lockdown/.test(text) ? 'Lockdown measures' : 'Population distancing measures',
      description: 'Broad contact/mobility reduction (offline-template interpretation).',
      effects: {
        contactMultiplier: /mask/.test(text) ? 0.8 : 0.6,
        mobilityMultiplier: /lockdown|curfew/.test(text) ? 0.4 : 0.7,
        ...(isolation !== undefined ? { isolationRate: isolation } : {}),
      },
      schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
      compliance: 0.85,
    })
  }

  return specs.map((s, i) => ({
    id: `plan-pol-${i}-${Date.now()}`,
    name: s.name,
    description: s.description,
    category: s.target === 'eligible-population' ? 'vaccination' as const
      : s.target === 'mosquito-vectors' ? 'vector-control' as const
      : s.target === 'schools' || s.target === 'commercial-stores' ? 'closure' as const
      : s.target === 'public-transport' ? 'capacity' as const
      : 'movement' as const,
    target: s.target,
    regionIds: scope,
    startDay: s.startDay ?? 7,
    ...(s.endDay !== undefined ? { endDay: s.endDay } : {}),
    schedule: s.schedule ?? { daysOfWeek: [], startHour: 0, endHour: 24 },
    effects: s.effects,
    compliance: s.compliance ?? 0.85,
    priority: i,
    enabled: true,
    origin: 'template' as const,
  }))
}

export function planLocally(prompt: string, availableRegionIds: string[]): ScenarioPlanDraft {
  const text = prompt.toLowerCase()
  const regions = findRegions(text, availableRegionIds)
  const disease = detectDisease(text)
  const durationDays = extractDuration(text)
  const policies = detectPolicies(text, regions)

  const warnings: string[] = []
  const assumptions = [
    'Generated by the offline template planner — NOT AI output. Review every parameter.',
    'Policy effects are modelling assumptions, not real-world efficacy estimates.',
  ]
  if (regions.length === 0) {
    warnings.push('No region could be identified — defaulting to all available regions.')
  }
  if (policies.length === 0) {
    warnings.push('No policies detected in the request — scenario has no interventions.')
  }
  if (disease.note) assumptions.push(disease.note)

  return {
    ...(disease.diseaseId ? { diseaseId: disease.diseaseId } : {}),
    ...(disease.custom ? { disease: disease.custom } : {}),
    regionIds: regions.length ? regions : [...availableRegionIds],
    originRegionId: regions[0] ?? availableRegionIds[0] ?? 'lahore',
    initialInfectious: extractInfectious(text),
    initialExposed: 0,
    durationDays,
    policies,
    assumptions,
    warnings,
    clarifications: policies.length === 0
      ? ['Which prevention policies should be applied? (e.g. school closures, transport limits, vaccination)']
      : undefined,
  }
}
