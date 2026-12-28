import { REGIONS, DEFAULT_MOBILITY, getRegion } from './regions'
import type {
  DaySnapshot,
  MobilityLink,
  PreventionPolicy,
  Region,
  RegionDayState,
  ScenarioConfig,
  SimDiseaseParams,
  SimulationEvent,
  SimulationRun,
  ScheduledIntervention,
} from './types'
import {
  combinePolicyEffects,
  HOURS_PER_DAY,
  isPolicyActiveAt,
  isPolicyActiveOnDay,
} from './policies'

/**
 * Deterministic metapopulation transmission engine.
 *
 * TIME MODEL — HOURLY SUB-STEPS, DAILY SNAPSHOTS
 * -------------------------------------------------
 * The ODE system is integrated in hourly steps (24 per simulated day,
 * dt = 1/24 day) so prevention policies with intraday schedules
 * (e.g. "stores closed 21:00–06:00", "Fridays only") activate and
 * deactivate at the correct simulated hour. All rate parameters are
 * per-day; hourly fluxes scale by dt. Snapshot semantics are unchanged:
 * snapshot[day] shows start-of-day compartments and `newInfections` is
 * the total accrued DURING that day. Events and legacy interventions
 * remain day-granular (their modifiers are constant across the day's
 * 24 hours); only PreventionPolicy objects get hourly resolution.
 *
 * MODEL (directly-transmitted diseases, modelType 'seir'):
 *
 *   Per region i, per hour:
 *     infectionFlux_i = beta_i * S_i * P_i * dt
 *     P_i = Ieff_i / N_i + Σ_j mix_ij * Ieff_j / N_j        (imported prevalence)
 *     Ieff_i = I_i * (1 - isolationRate_i)
 *     beta_i = disease.beta * betaMult_i * contactMult_i
 *     mix_ij = link.mixing * min(mobilityMult_i, mobilityMult_j)
 *
 *   S' = S - infectionFlux
 *   E' = E + infectionFlux - sigma*E*dt
 *   I' = I + sigma*E*dt - gamma*I*dt
 *   R' = R + gamma*I*dt
 *
 * MODEL (vector-borne diseases, modelType 'vector-host') — simplified
 * Ross–Macdonald style, per region:
 *   M_i   = mosquitoesPerHuman * N_i * vectorCapacityMult_i  (at carrying capacity)
 *   y_i   = Vi / M_i  (fraction of mosquitoes infectious)
 *   human infection flux = a * Vi/N_i * S_i * p_v2h * dt
 *   mosquito infection flux = a * (I_i/N_i) * Vs * p_h2v * dt
 *   Vi' = Vi + mosquitoInfection - mu_v * Vi * dt
 *   human SEIR uses the vector-driven infection flux (beta unused).
 *   Extrinsic incubation in mosquitoes is NOT modelled (documented).
 *
 * Vaccination: legacy interventions move S -> R once at startDay;
 * vaccination EVENTS spread S -> R at a daily compounding rate;
 * PreventionPolicy campaigns (target 'eligible-population') move a
 * configured number of persons per day during their active hours,
 * capped at a coverage target — all evaluated hourly.
 *
 * POLICY OVERLAP: see combinePolicyEffects() in policies.ts — prevented
 * fractions add linearly and are floored; documented approximation.
 *
 * The whole run is precomputed so any day can be inspected.
 * ALL OUTPUT IS HYPOTHETICAL MODEL OUTPUT — not a prediction.
 */

const DT = 1 / HOURS_PER_DAY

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

/** Resolve per-region modifiers for a given day from events + interventions (day-granular). */
function resolveDayModifiers(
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

/** Day-level isolation rate from legacy interventions. */
function dayIsolationRate(config: ScenarioConfig, regionId: string, day: number): number {
  let iso = 0
  for (const iv of config.interventions) {
    if (isInterventionActive(iv, day) && regionInScope(iv.regionIds, regionId) &&
        iv.effects.isolationRate !== undefined) {
      iso += iv.effects.isolationRate
    }
  }
  return iso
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

  // --- Prevention policies ---
  const seenPolicyIds = new Set<string>()
  for (const p of config.policies ?? []) {
    if (!p.id) errors.push('policy missing id')
    else if (seenPolicyIds.has(p.id)) errors.push(`duplicate policy id: ${p.id}`)
    else seenPolicyIds.add(p.id)
    if (!Number.isInteger(p.startDay) || p.startDay < 0 || p.startDay > config.durationDays)
      errors.push(`policy "${p.name}": startDay out of range`)
    if (p.endDay !== undefined && (!Number.isInteger(p.endDay) || p.endDay <= p.startDay || p.endDay > config.durationDays + 1))
      errors.push(`policy "${p.name}": endDay must be an integer in (startDay, durationDays+1]`)
    if (p.compliance < 0 || p.compliance > 1)
      errors.push(`policy "${p.name}": compliance must be in [0,1]`)
    for (const rid of p.regionIds) {
      if (!ids.has(rid)) errors.push(`policy "${p.name}" references unknown region ${rid}`)
    }
    const sh = p.schedule.startHour ?? 0
    const eh = p.schedule.endHour ?? HOURS_PER_DAY
    if (!Number.isInteger(sh) || sh < 0 || sh > 23) errors.push(`policy "${p.name}": startHour must be 0–23`)
    if (!Number.isInteger(eh) || eh < 1 || eh > 24) errors.push(`policy "${p.name}": endHour must be 1–24`)
    for (const dow of p.schedule.daysOfWeek ?? []) {
      if (!Number.isInteger(dow) || dow < 0 || dow > 6) errors.push(`policy "${p.name}": invalid dayOfWeek ${dow}`)
    }
    const fx = p.effects
    for (const [k, val] of Object.entries({
      contactMultiplier: fx.contactMultiplier,
      mobilityMultiplier: fx.mobilityMultiplier,
      vectorCapacityMultiplier: fx.vectorCapacityMultiplier,
      isolationRate: fx.isolationRate,
      vaccinationDailyCapacity: fx.vaccinationDailyCapacity,
      vaccinationCoverageTarget: fx.vaccinationCoverageTarget,
    })) {
      if (val === undefined) continue
      const lo = k === 'isolationRate' || k === 'vaccinationCoverageTarget' ? 0 : 0.01
      const hi = k === 'vaccinationDailyCapacity' ? 1e9 : k === 'isolationRate' || k === 'vaccinationCoverageTarget' ? 1 : 10
      if (typeof val !== 'number' || !Number.isFinite(val) || val < lo || val > hi)
        errors.push(`policy "${p.name}": ${k} out of range`)
    }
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

  const policies = config.policies ?? []
  const startWeekday = config.startWeekday ?? 1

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

  const mobilityByRegion = new Map<string, MobilityLink[]>()
  const activeRegionIds = new Set(regions.map((r) => r.id))
  for (const link of config.mobility) {
    if (!activeRegionIds.has(link.a) || !activeRegionIds.has(link.b)) continue
    mobilityByRegion.set(link.a, [...(mobilityByRegion.get(link.a) ?? []), link])
    mobilityByRegion.set(link.b, [...(mobilityByRegion.get(link.b) ?? []), { a: link.b, b: link.a, mixing: link.mixing }])
  }

  // Vaccination policy progress: cumulative persons moved per policy|region,
  // capped at coverageTarget * population.
  const vacMoved = new Map<string, number>()

  const days: DaySnapshot[] = []
  const firstLocalDay = new Map<string, number>()
  const attackMilestones = new Map<string, number>()

  for (let day = 0; day <= config.durationDays; day++) {
    const dayLog: string[] = []

    // --- Start-of-day one-time effects (unchanged semantics) ---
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

    // Capture start-of-day compartments for the snapshot.
    const preStep = new Map<string, { S: number; E: number; I: number; R: number; cum: number; Vi: number }>()
    for (const r of regions) {
      const st = state.get(r.id)!
      preStep.set(r.id, { S: st.S, E: st.E, I: st.I, R: st.R, cum: st.cum, Vi: st.Vi })
    }

    // Day-level modifiers + isolation (events & legacy interventions are
    // constant across the day's hours).
    const dayMods = new Map<string, Modifiers>()
    const dayIso = new Map<string, number>()
    for (const r of regions) {
      dayMods.set(r.id, resolveDayModifiers(config, r.id, day))
      dayIso.set(r.id, clamp(dayIsolationRate(config, r.id, day), 0, 0.95))
    }

    // Active policies today (any hour, any in-scope selected region).
    const activePolicyIds = new Set<string>()
    for (const p of policies) {
      if (!p.enabled) continue
      const scoped = p.regionIds.length === 0 || regions.some((r) => p.regionIds.includes(r.id))
      if (!scoped) continue
      if (isPolicyActiveOnDay(p, day, startWeekday)) activePolicyIds.add(p.id)
    }

    // --- Hourly integration ---
    // Per-region accumulators for daily averages + infection totals.
    const acc = new Map<string, {
      beta: number; contact: number; mobility: number; vector: number
      isoHours: number; activePolicyHours: number; newInfections: number
    }>()
    for (const r of regions) {
      acc.set(r.id, { beta: 0, contact: 0, mobility: 0, vector: 0, isoHours: 0, activePolicyHours: 0, newInfections: 0 })
    }

    if (day < config.durationDays) {
      for (let h = 0; h < HOURS_PER_DAY; h++) {
        // Resolve per-region hourly modifiers (day mods × policy effects).
        const hourMods = new Map<string, Modifiers>()
        const hourIso = new Map<string, number>()
        for (const r of regions) {
          const dm = dayMods.get(r.id)!
          const pe = combinePolicyEffects(policies, r.id, day, h, startWeekday)
          const m: Modifiers = {
            betaMultiplier: dm.betaMultiplier,
            contactMultiplier: dm.contactMultiplier * pe.contactMultiplier,
            mobilityMultiplier: dm.mobilityMultiplier * pe.mobilityMultiplier,
            vectorCapacityMultiplier: dm.vectorCapacityMultiplier * pe.vectorCapacityMultiplier,
            healthcareCapacityIndex: dm.healthcareCapacityIndex,
            vaccinationCampaignActive: dm.vaccinationCampaignActive,
            closureActive: dm.closureActive || pe.contactMultiplier < 1 || pe.mobilityMultiplier < 1,
          }
          hourMods.set(r.id, m)
          // probabilistic-union isolation: day-level then policy-level
          const dayIsoRate = dayIso.get(r.id) ?? 0
          hourIso.set(r.id, clamp(dayIsoRate + pe.isolationRate * (1 - dayIsoRate), 0, 0.95))

          const a = acc.get(r.id)!
          a.beta += m.betaMultiplier
          a.contact += m.contactMultiplier
          a.mobility += m.mobilityMultiplier
          a.vector += m.vectorCapacityMultiplier
          a.isoHours += hourIso.get(r.id)!
          if (pe.contactMultiplier !== 1 || pe.mobilityMultiplier !== 1 ||
              pe.vectorCapacityMultiplier !== 1 || pe.isolationRate > 0) {
            a.activePolicyHours++
          }
        }

        // Imported prevalence pressure for this hour.
        const pressure = new Map<string, number>()
        for (const r of regions) {
          let imported = 0
          for (const link of mobilityByRegion.get(r.id) ?? []) {
            const otherId = link.a === r.id ? link.b : link.a
            const other = state.get(otherId)
            const otherRegion = regions.find((x) => x.id === otherId)!
            if (!other) continue
            const otherIso = hourIso.get(otherId) ?? 0
            const otherIeff = other.I * (1 - otherIso)
            const mobMult = Math.min(
              hourMods.get(r.id)!.mobilityMultiplier,
              hourMods.get(otherId)!.mobilityMultiplier,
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
          const m = hourMods.get(r.id)!
          let inf = 0
          let newVi = st.Vi

          if (disease.modelType === 'seir') {
            const betaEff = disease.beta * m.betaMultiplier * m.contactMultiplier
            const isoRate = hourIso.get(r.id) ?? 0
            const Ieff = st.I * (1 - isoRate)
            const P = (N > 0 ? Ieff / N : 0) + (pressure.get(r.id) ?? 0)
            inf = betaEff * st.S * P * DT
          } else if (disease.modelType === 'vector-host' && disease.vector) {
            const v = disease.vector
            const K = v.mosquitoesPerHuman * N * m.vectorCapacityMultiplier
            const Vi = Math.min(st.Vi, K)
            const Vs = Math.max(0, K - Vi)
            const a = v.bitingRate
            const humanInfFlux = a * (Vi / N) * st.S * v.probVectorToHuman * DT
            const mosqInfFlux = a * (st.I / N) * Vs * v.probHumanToVector * DT
            const importRate = a * v.mosquitoesPerHuman * v.probVectorToHuman
            const importFlux = importRate * st.S * (pressure.get(r.id) ?? 0) * DT
            inf = humanInfFlux + importFlux
            newVi = Math.max(0, Math.min(K, Vi + mosqInfFlux - v.mosquitoMortality * Vi * DT))
          }

          flux.set(r.id, {
            inf: clamp(inf, 0, st.S),
            prog: disease.sigma * st.E * DT,
            rec: disease.gamma * st.I * DT,
            newVi,
          })
        }

        // Apply this hour's transition + hourly-rate events/policies.
        for (const r of regions) {
          const st = state.get(r.id)!
          const f = flux.get(r.id)!
          st.S -= f.inf
          st.E = Math.max(0, st.E + f.inf - f.prog)
          st.I = Math.max(0, st.I + f.prog - f.rec)
          st.R = Math.min(r.population, st.R + f.rec)
          st.cum += f.inf
          st.Vi = f.newVi
          acc.get(r.id)!.newInfections += f.inf

          // Vaccination campaign events: hourly share of the daily rate.
          for (const ev of config.events) {
            if (!isEventActive(ev, day) || !ev.effects.vaccinationFraction) continue
            if (!regionInScope(ev.regionIds, r.id)) continue
            const rate = campaignRates.get(`${ev.id}:${r.id}`) ??
              (1 - Math.pow(1 - (ev.effects.vaccinationFraction ?? 0), 1 / (ev.durationDays ?? 1)))
            const hourlyRate = 1 - Math.pow(1 - rate, DT)
            const move = st.S * hourlyRate
            st.S -= move
            st.R += move
          }

          // Daily exposed inflow events: spread evenly across hours.
          for (const ev of config.events) {
            if (!isEventActive(ev, day) || !ev.effects.dailyExposedInflow) continue
            if (!regionInScope(ev.regionIds, r.id)) continue
            const add = Math.min(ev.effects.dailyExposedInflow * DT, st.S)
            st.S -= add
            st.E += add
            st.cum += add
          }

          // Prevention policies: vaccination campaigns with hourly capacity.
          for (const p of policies) {
            if (!p.enabled || p.target !== 'eligible-population') continue
            if (!regionInScope(p.regionIds, r.id)) continue
            if (!isPolicyActiveAt(p, day, h, startWeekday)) continue
            const capFrac = p.effects.vaccinationCoverageTarget
            const dailyCap = p.effects.vaccinationDailyCapacity
            if (capFrac === undefined || dailyCap === undefined || dailyCap <= 0) continue
            const key = `${p.id}:${r.id}`
            const cap = capFrac * r.population
            const moved = vacMoved.get(key) ?? 0
            const remaining = Math.max(0, cap - moved)
            if (remaining <= 0) continue
            const perHour = Math.min(dailyCap * DT, remaining, st.S)
            if (perHour <= 0) continue
            st.S -= perHour
            st.R += perHour
            vacMoved.set(key, moved + perHour)
          }
        }
      }
    }

    // --- Build snapshot for start-of-day state ---
    const snapRegions: Record<string, RegionDayState> = {}
    const totals = { susceptible: 0, exposed: 0, infectious: 0, recovered: 0, cumulativeInfections: 0, newInfections: 0 }
    const activeEventIds: string[] = []

    for (const ev of config.events) {
      if (isEventActive(ev, day)) activeEventIds.push(ev.id)
    }

    for (const r of regions) {
      const pre = preStep.get(r.id)!
      const a = acc.get(r.id)!
      const N = r.population
      const cumRate = N > 0 ? pre.cum / N : 0
      const n = HOURS_PER_DAY
      const dm = dayMods.get(r.id)!

      // vaccinationCampaignActive: day-level flag OR any vac policy active today in scope
      let vacActive = dm.vaccinationCampaignActive
      if (!vacActive) {
        for (const p of policies) {
          if (p.enabled && p.target === 'eligible-population' &&
              regionInScope(p.regionIds, r.id) && isPolicyActiveOnDay(p, day, startWeekday)) {
            vacActive = true
            break
          }
        }
      }

      snapRegions[r.id] = {
        susceptible: Math.round(pre.S),
        exposed: Math.round(pre.E),
        infectious: Math.round(pre.I),
        recovered: Math.round(pre.R),
        cumulativeInfections: Math.round(pre.cum),
        newInfections: Math.round(a.newInfections),
        infectiousVectors: disease.modelType === 'vector-host' ? Math.round(pre.Vi) : 0,
        attackRate: cumRate,
        modifiers: {
          betaMultiplier: a.beta / n || 1,
          contactMultiplier: a.contact / n || 1,
          mobilityMultiplier: a.mobility / n || 1,
          vectorCapacityMultiplier: a.vector / n || 1,
          healthcareCapacityIndex: dm.healthcareCapacityIndex,
          vaccinationCampaignActive: vacActive,
          closureActive: dm.closureActive || (a.contact / n) < 0.99 || (a.mobility / n) < 0.99,
          policyActiveFraction: a.activePolicyHours / n,
        },
      }
      totals.susceptible += Math.round(pre.S)
      totals.exposed += Math.round(pre.E)
      totals.infectious += Math.round(pre.I)
      totals.recovered += Math.round(pre.R)
      totals.cumulativeInfections += Math.round(pre.cum)
      totals.newInfections += Math.round(a.newInfections)

      // Milestone logs (evaluated on start-of-day state).
      if (pre.I > 0 && !firstLocalDay.has(r.id)) {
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

    days.push({
      day,
      regions: snapRegions,
      totals,
      activeEventIds,
      activePolicyIds: [...activePolicyIds],
      log: dayLog,
    })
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
