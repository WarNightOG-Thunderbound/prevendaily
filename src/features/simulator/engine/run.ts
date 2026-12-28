import { REGIONS, DEFAULT_MOBILITY, getRegion } from './regions'
import type {
  DaySnapshot,
  MobilityLink,
  Region,
  RegionDayState,
  ScenarioConfig,
  SimDiseaseParams,
  SimulationEvent,
  SimulationRun,
  ScheduledIntervention,
} from './types'

/**
 * Deterministic metapopulation transmission engine.
 *
 * MODEL (directly-transmitted diseases, modelType 'seir'):
 *
 *   Per region i, per day:
 *     infectionFlux_i = beta_i * S_i * P_i
 *     P_i = Ieff_i / N_i + Σ_j mix_ij * Ieff_j / N_j        (imported prevalence)
 *     Ieff_i = I_i * (1 - isolationRate_i)
 *     beta_i = disease.beta * betaMult_i * contactMult_i
 *     mix_ij = link.mixing * min(mobilityMult_i, mobilityMult_j)
 *
 *   S' = S - infectionFlux
 *   E' = E + infectionFlux - sigma*E
 *   I' = I + sigma*E - gamma*I
 *   R' = R + gamma*I
 *
 * MODEL (vector-borne diseases, modelType 'vector-host') — simplified
 * Ross–Macdonald style, per region:
 *   M_i   = mosquitoesPerHuman * N_i * vectorCapacityMult_i  (at carrying capacity)
 *   y_i   = Vi / M_i  (fraction of mosquitoes infectious)
 *   human infection flux = a * Vi/N_i * S_i * p_v2h
 *   mosquito infection flux = a * (I_i/N_i) * Vs * p_h2v
 *   Vi' = Vi + mosquitoInfection - mu_v * Vi
 *   human SEIR uses the vector-driven infection flux (beta unused).
 *   Extrinsic incubation in mosquitoes is NOT modelled (documented).
 *
 * Vaccination campaigns move S -> R at a constant daily rate while active.
 * Events/interventions resolve to per-region-per-day modifiers before
 * each step; the whole run is precomputed so any day can be inspected.
 *
 * ALL OUTPUT IS HYPOTHETICAL MODEL OUTPUT — not a prediction.
 */

interface RegionState {
  S: number
  E: number
  I: number
  R: number
  cum: number
  Vi: number // infectious mosquitoes (vector-host only)
}

interface Modifiers {
  betaMultiplier: number
  contactMultiplier: number
  mobilityMultiplier: number
  vectorCapacityMultiplier: number
  healthcareCapacityIndex: number | null
  vaccinationCampaignActive: boolean
  closureActive: boolean
}

const NEUTRAL_MODS: Modifiers = {
  betaMultiplier: 1,
  contactMultiplier: 1,
  mobilityMultiplier: 1,
  vectorCapacityMultiplier: 1,
  healthcareCapacityIndex: null,
  vaccinationCampaignActive: false,
  closureActive: false,
}

function isEventActive(ev: SimulationEvent, day: number): boolean {
  if (day < ev.startDay) return false
  if (ev.durationDays === undefined) return true
  return day < ev.startDay + ev.durationDays
}

function isInterventionActive(iv: ScheduledIntervention, day: number): boolean {
  return day >= iv.startDay
}

function regionInScope(ids: string[], regionId: string): boolean {
  return ids.length === 0 || ids.includes(regionId)
}

/** Resolve per-region modifiers for a given day from events + interventions. */
function resolveModifiers(
  config: ScenarioConfig,
  regionId: string,
  day: number,
): Modifiers {
  const mods: Modifiers = { ...NEUTRAL_MODS }

  for (const ev of config.events) {
    if (!isEventActive(ev, day) || !regionInScope(ev.regionIds, regionId)) continue
    const fx = ev.effects
    if (fx.betaMultiplier !== undefined) mods.betaMultiplier *= fx.betaMultiplier
    if (fx.contactMultiplier !== undefined) mods.contactMultiplier *= fx.contactMultiplier
    if (fx.mobilityMultiplier !== undefined) mods.mobilityMultiplier *= fx.mobilityMultiplier
    if (fx.vectorCapacityMultiplier !== undefined)
      mods.vectorCapacityMultiplier *= fx.vectorCapacityMultiplier
    if (fx.healthcareCapacityIndex !== undefined)
      mods.healthcareCapacityIndex = fx.healthcareCapacityIndex
    if ((fx.vaccinationFraction ?? 0) > 0) mods.vaccinationCampaignActive = true
    if ((fx.contactMultiplier ?? 1) < 1 || (fx.mobilityMultiplier ?? 1) < 1)
      mods.closureActive = true
  }

  for (const iv of config.interventions) {
    if (!isInterventionActive(iv, day) || !regionInScope(iv.regionIds, regionId)) continue
    const fx = iv.effects
    if (fx.contactMultiplier !== undefined) mods.contactMultiplier *= fx.contactMultiplier
    if (fx.mobilityMultiplier !== undefined) mods.mobilityMultiplier *= fx.mobilityMultiplier
    if (fx.vectorCapacityMultiplier !== undefined)
      mods.vectorCapacityMultiplier *= fx.vectorCapacityMultiplier
  }

  return mods
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x))
}

function validateScenario(config: ScenarioConfig): string[] {
  const errors: string[] = []
  const ids = new Set(REGIONS.map((r) => r.id))

  if (config.regionIds.length === 0) errors.push('At least one region is required')
  for (const id of config.regionIds) {
    if (!ids.has(id)) errors.push(`Unknown region: ${id}`)
  }
  if (config.durationDays <= 0 || config.durationDays > 1825) {
    errors.push('durationDays must be between 1 and 1825')
  }
  const d = config.disease
  if (d.modelType === 'seir') {
    if (d.beta <= 0) errors.push('beta must be > 0 for SEIR diseases')
  }
  if (d.gamma <= 0) errors.push('gamma must be > 0')
  if (d.sigma <= 0) errors.push('sigma must be > 0')
  if (d.modelType === 'vector-host') {
    const v = d.vector
    if (!v) errors.push('vector-host disease requires vector parameters')
    else {
      if (v.mosquitoesPerHuman <= 0) errors.push('mosquitoesPerHuman must be > 0')
      if (v.bitingRate <= 0) errors.push('bitingRate must be > 0')
      if (v.mosquitoMortality <= 0 || v.mosquitoMortality >= 1)
        errors.push('mosquitoMortality must be in (0,1)')
      for (const [k, val] of Object.entries({
        probVectorToHuman: v.probVectorToHuman,
        probHumanToVector: v.probHumanToVector,
      })) {
        if (val < 0 || val > 1) errors.push(`${k} must be in [0,1]`)
      }
    }
  }

  const regionPop = new Map(REGIONS.map((r) => [r.id, r.population]))
  for (const [rid, n] of Object.entries(config.initialInfectious)) {
    const pop = regionPop.get(rid)
    if (pop === undefined) errors.push(`initialInfectious references unknown region ${rid}`)
    else if (n < 0 || n > pop) errors.push(`initialInfectious for ${rid} out of range`)
  }
  for (const [rid, n] of Object.entries(config.initialExposed ?? {})) {
    const pop = regionPop.get(rid)
    if (pop === undefined) errors.push(`initialExposed references unknown region ${rid}`)
    else if (n < 0 || n > pop) errors.push(`initialExposed for ${rid} out of range`)
  }

  for (const link of config.mobility) {
    if (!ids.has(link.a) || !ids.has(link.b)) errors.push('mobility link references unknown region')
    if (link.mixing < 0 || link.mixing > 0.5) errors.push('mobility mixing must be in [0, 0.5]')
  }

  for (const ev of config.events) {
    if (ev.startDay < 0 || ev.startDay > config.durationDays)
      errors.push(`event "${ev.name}" startDay out of range`)
    for (const rid of ev.regionIds) {
      if (!ids.has(rid)) errors.push(`event "${ev.name}" references unknown region ${rid}`)
    }
    const fx = ev.effects
    for (const [k, val] of Object.entries({
      betaMultiplier: fx.betaMultiplier,
      mobilityMultiplier: fx.mobilityMultiplier,
      vectorCapacityMultiplier: fx.vectorCapacityMultiplier,
      contactMultiplier: fx.contactMultiplier,
    })) {
      if (val !== undefined && (val <= 0 || val > 10))
        errors.push(`event "${ev.name}": ${k} out of range`)
    }
    if (fx.vaccinationFraction !== undefined && (fx.vaccinationFraction < 0 || fx.vaccinationFraction > 1))
      errors.push(`event "${ev.name}": vaccinationFraction must be in [0,1]`)
    if (fx.initialInfectious !== undefined && fx.initialInfectious < 0)
      errors.push(`event "${ev.name}": initialInfectious must be >= 0`)
    if (fx.dailyExposedInflow !== undefined && fx.dailyExposedInflow < 0)
      errors.push(`event "${ev.name}": dailyExposedInflow must be >= 0`)
  }

  for (const iv of config.interventions) {
    if (iv.startDay < 0 || iv.startDay > config.durationDays)
      errors.push(`intervention "${iv.name}" startDay out of range`)
    for (const rid of iv.regionIds) {
      if (!ids.has(rid)) errors.push(`intervention "${iv.name}" references unknown region ${rid}`)
    }
    if (iv.effects.vaccinationCoverage !== undefined &&
        (iv.effects.vaccinationCoverage < 0 || iv.effects.vaccinationCoverage > 1))
      errors.push(`intervention "${iv.name}": vaccinationCoverage must be in [0,1]`)
    if (iv.effects.isolationRate !== undefined &&
        (iv.effects.isolationRate < 0 || iv.effects.isolationRate > 1))
      errors.push(`intervention "${iv.name}": isolationRate must be in [0,1]`)
  }

  return errors
}

export function runScenario(config: ScenarioConfig): SimulationRun {
  const errors = validateScenario(config)
  if (errors.length > 0) {
    throw new Error(`Invalid scenario: ${errors.join('; ')}`)
  }

  const disease = config.disease
  const regions = config.regionIds
    .map((id) => getRegion(id))
    .filter((r): r is Region => r !== undefined)

  // State per region.
  const state = new Map<string, RegionState>()
  for (const r of regions) {
    const N = r.population
    const I0 = config.initialInfectious[r.id] ?? 0
    const E0 = config.initialExposed?.[r.id] ?? 0
    state.set(r.id, {
      S: Math.max(0, N - I0 - E0),
      E: E0,
      I: I0,
      R: 0,
      cum: I0 + E0,
      Vi: 0,
    })
    // Seed infectious mosquitoes proportional to initial infectious humans
    // for vector-host diseases (documented assumption).
    if (disease.modelType === 'vector-host' && disease.vector && I0 > 0) {
      const st = state.get(r.id)!
      const M = disease.vector.mosquitoesPerHuman * N
      st.Vi = Math.min(M * 0.05, I0 * disease.vector.mosquitoesPerHuman * 0.5)
    }
  }

  // Isolation lookup per region/day is resolved via modifiers; interventions
  // also carry isolationRate/vaccinationCoverage — handle separately below.
  const mobilityByRegion = new Map<string, MobilityLink[]>()
  const activeRegionIds = new Set(regions.map((r) => r.id))
  for (const link of config.mobility) {
    if (!activeRegionIds.has(link.a) || !activeRegionIds.has(link.b)) continue
    mobilityByRegion.set(link.a, [...(mobilityByRegion.get(link.a) ?? []), link])
    mobilityByRegion.set(link.b, [...(mobilityByRegion.get(link.b) ?? []), { a: link.b, b: link.a, mixing: link.mixing }])
  }

  const days: DaySnapshot[] = []
  const firstLocalDay = new Map<string, number>()
  const attackMilestones = new Map<string, number>() // region -> milestone key -> day

  for (let day = 0; day <= config.durationDays; day++) {
    const dayLog: string[] = []

    // --- Apply effects scheduled for the start of this day ---
    // (one-time introductions, vaccination coverage, campaign/inflow rates)

    // Interventions: one-time vaccination at startDay; isolation is a
    // persistent modifier resolved below.
    for (const iv of config.interventions) {
      if (iv.startDay !== day) continue
      for (const r of regions) {
        if (!regionInScope(iv.regionIds, r.id)) continue
        if (iv.effects.vaccinationCoverage !== undefined && iv.effects.vaccinationCoverage > 0) {
          const st = state.get(r.id)!
          const move = st.S * iv.effects.vaccinationCoverage
          st.S -= move
          st.R += move
          dayLog.push(`Day ${day}: vaccination intervention in ${r.name} — ${(iv.effects.vaccinationCoverage * 100).toFixed(0)}% of susceptibles immunised.`)
        }
      }
    }

    // Events starting today: one-time introductions + campaign rate setup.
    const campaignRates = new Map<string, number>()
    for (const ev of config.events) {
      if (ev.startDay === day) {
        for (const r of regions) {
          if (!regionInScope(ev.regionIds, r.id)) continue
          const st = state.get(r.id)!
          if (ev.effects.initialInfectious !== undefined && ev.effects.initialInfectious > 0) {
            const add = Math.min(ev.effects.initialInfectious, st.S)
            st.S -= add
            st.I += add
            st.cum += add
            dayLog.push(`Day ${day}: "${ev.name}" — ${add} infectious individuals introduced in ${r.name}.`)
          }
          if ((ev.effects.vaccinationFraction ?? 0) > 0 && ev.durationDays && ev.durationDays > 0) {
            campaignRates.set(`${ev.id}:${r.id}`, 1 - Math.pow(1 - (ev.effects.vaccinationFraction ?? 0), 1 / ev.durationDays))
          }
        }
        dayLog.push(`Day ${day}: event started — "${ev.name}".`)
      }
      if (ev.durationDays !== undefined && ev.startDay + ev.durationDays === day) {
        dayLog.push(`Day ${day}: event ended — "${ev.name}".`)
      }
    }

    // Daily vaccination campaign moves (events active today).
    for (const ev of config.events) {
      if (!isEventActive(ev, day) || !ev.effects.vaccinationFraction) continue
      for (const r of regions) {
        if (!regionInScope(ev.regionIds, r.id)) continue
        const rate = campaignRates.get(`${ev.id}:${r.id}`) ??
          (1 - Math.pow(1 - (ev.effects.vaccinationFraction ?? 0), 1 / (ev.durationDays ?? 1)))
        const st = state.get(r.id)!
        const move = st.S * rate
        st.S -= move
        st.R += move
      }
    }

    // Daily exposed inflow events.
    for (const ev of config.events) {
      if (!isEventActive(ev, day) || !ev.effects.dailyExposedInflow) continue
      for (const r of regions) {
        if (!regionInScope(ev.regionIds, r.id)) continue
        const st = state.get(r.id)!
        const add = Math.min(ev.effects.dailyExposedInflow, st.S)
        st.S -= add
        st.E += add
        st.cum += add
      }
    }

    // --- Resolve modifiers + isolation for today ---
    const mods = new Map<string, Modifiers>()
    const iso = new Map<string, number>()
    for (const r of regions) {
      mods.set(r.id, resolveModifiers(config, r.id, day))
      let isoRate = 0
      for (const iv of config.interventions) {
        if (isInterventionActive(iv, day) && regionInScope(iv.regionIds, r.id) &&
            iv.effects.isolationRate !== undefined) {
          isoRate += iv.effects.isolationRate
        }
      }
      iso.set(r.id, isoRate)
    }

    // --- Compute today's fluxes (pure read of current state) ---
    const pressure = new Map<string, number>()
    for (const r of regions) {
      const st = state.get(r.id)!
      const N = r.population
      const isoRate = clamp(iso.get(r.id) ?? 0, 0, 0.95)
      const Ieff = st.I * (1 - isoRate)
      let imported = 0
      for (const link of mobilityByRegion.get(r.id) ?? []) {
        const otherId = link.a === r.id ? link.b : link.a
        const other = state.get(otherId)
        const otherRegion = regions.find((x) => x.id === otherId)!
        if (!other) continue
        const otherIso = clamp(iso.get(otherId) ?? 0, 0, 0.95)
        const otherIeff = other.I * (1 - otherIso)
        const mobMult = Math.min(
          mods.get(r.id)!.mobilityMultiplier,
          mods.get(otherId)!.mobilityMultiplier,
        )
        imported += link.mixing * mobMult * (otherIeff / otherRegion.population)
      }
      pressure.set(r.id, imported)
    }

    interface Flux { inf: number; prog: number; rec: number; newVi: number }
    const flux = new Map<string, Flux>()
    for (const r of regions) {
      const st = state.get(r.id)!
      const N = r.population
      const m = mods.get(r.id)!
      let inf = 0
      let newVi = st.Vi

      if (disease.modelType === 'seir') {
        const betaEff = disease.beta * m.betaMultiplier * m.contactMultiplier
        const isoRate = clamp(iso.get(r.id) ?? 0, 0, 0.95)
        const Ieff = st.I * (1 - isoRate)
        const P = (N > 0 ? Ieff / N : 0) + (pressure.get(r.id) ?? 0)
        inf = betaEff * st.S * P
      } else if (disease.modelType === 'vector-host' && disease.vector) {
        const v = disease.vector
        const K = v.mosquitoesPerHuman * N * m.vectorCapacityMultiplier
        const Vi = Math.min(st.Vi, K)
        const Vs = Math.max(0, K - Vi)
        const a = v.bitingRate
        const humanInfFlux = a * (Vi / N) * st.S * v.probVectorToHuman
        const mosqInfFlux = a * (st.I / N) * Vs * v.probHumanToVector
        // Cross-region import approximation (see header docs).
        const importRate = a * v.mosquitoesPerHuman * v.probVectorToHuman
        const importFlux = importRate * st.S * (pressure.get(r.id) ?? 0)
        inf = humanInfFlux + importFlux
        newVi = Math.max(0, Math.min(K, Vi + mosqInfFlux - v.mosquitoMortality * Vi))
      }

      flux.set(r.id, {
        inf: clamp(inf, 0, st.S),
        prog: disease.sigma * st.E,
        rec: disease.gamma * st.I,
        newVi,
      })
    }

    // --- Build snapshot for start-of-day state (before this day's step) ---
    const snapRegions: Record<string, RegionDayState> = {}
    const totals = { susceptible: 0, exposed: 0, infectious: 0, recovered: 0, cumulativeInfections: 0, newInfections: 0 }
    const activeEventIds: string[] = []

    for (const ev of config.events) {
      if (isEventActive(ev, day)) activeEventIds.push(ev.id)
    }

    for (const r of regions) {
      const st = state.get(r.id)!
      const m = mods.get(r.id)!
      const N = r.population
      const cumRate = N > 0 ? st.cum / N : 0
      const f = flux.get(r.id)!
      snapRegions[r.id] = {
        susceptible: Math.round(st.S),
        exposed: Math.round(st.E),
        infectious: Math.round(st.I),
        recovered: Math.round(st.R),
        cumulativeInfections: Math.round(st.cum),
        newInfections: Math.round(f.inf),
        infectiousVectors: disease.modelType === 'vector-host' ? Math.round(st.Vi) : 0,
        attackRate: cumRate,
        modifiers: { ...m },
      }
      totals.susceptible += Math.round(st.S)
      totals.exposed += Math.round(st.E)
      totals.infectious += Math.round(st.I)
      totals.recovered += Math.round(st.R)
      totals.cumulativeInfections += Math.round(st.cum)
      totals.newInfections += Math.round(f.inf)

      // Milestone logs.
      if (st.I > 0 && !firstLocalDay.has(r.id)) {
        firstLocalDay.set(r.id, day)
        if (day > 0) dayLog.push(`Day ${day}: first local transmission detected in ${r.name}.`)
      }
      for (const threshold of [0.01, 0.1, 0.5]) {
        const key = `${r.id}:${threshold}`
        if (cumRate >= threshold && !attackMilestones.has(key)) {
          attackMilestones.set(key, day)
          dayLog.push(`Day ${day}: ${r.name} cumulative infections passed ${(threshold * 100).toFixed(0)}% of population.`)
        }
      }
    }

    days.push({ day, regions: snapRegions, totals, activeEventIds, log: dayLog })

    // --- Apply this day's transition (skipped after final day) ---
    if (day === config.durationDays) break
    for (const r of regions) {
      const st = state.get(r.id)!
      const f = flux.get(r.id)!
      st.S -= f.inf
      st.E = Math.max(0, st.E + f.inf - f.prog)
      st.I = Math.max(0, st.I + f.prog - f.rec)
      st.R = Math.min(r.population, st.R + f.rec)
      st.cum += f.inf
      st.Vi = f.newVi
    }
  }

  // Peak day info appended to last snapshot's log for convenience.
  let peakDay = 0
  let peakI = -1
  for (const d of days) {
    if (d.totals.infectious > peakI) {
      peakI = d.totals.infectious
      peakDay = d.day
    }
  }
  days[days.length - 1]!.log.push(`Simulation complete. Peak infectious prevalence: ${peakI.toLocaleString()} on day ${peakDay}.`)

  const initialReproductionEstimate =
    disease.modelType === 'seir' && disease.gamma > 0
      ? disease.beta / disease.gamma
      : null

  return {
    config,
    disease,
    days,
    regions,
    initialReproductionEstimate,
  }
}

export { DEFAULT_MOBILITY }
export type { SimDiseaseParams }
