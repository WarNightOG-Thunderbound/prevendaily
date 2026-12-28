import type {
  Interventions,
  SimulationConfig,
  SimulationDay,
  SimulationResult,
} from '../../types/models'

/**
 * Deterministic SEIR transmission model.
 *
 * Compartment model integrated with daily (Euler) steps:
 *
 *   infectionFlux  = beta_eff * S * I / N
 *   progressionFlux = sigma * E
 *   recoveryFlux    = gamma * I
 *
 *   S' = S - infectionFlux
 *   E' = E + infectionFlux - progressionFlux
 *   I' = I + progressionFlux - recoveryFlux
 *   R' = R + recoveryFlux
 *
 * where beta_eff folds in intervention effects:
 *   beta_eff = beta * contactMultiplier * distancingMultiplier * (1 - isolationRate)
 *
 * Vaccination is applied at t=0: a fraction `vaccinationCoverage` of the
 * population is moved directly to the recovered (effectively immunised)
 * compartment before transmission begins.
 *
 * This is a deliberately simple mean-field model — it ignores age
 * structure, waning immunity, imports, and stochastic extinction. All
 * output is a HYPOTHETICAL MODEL RESULT, never a prediction of real events.
 */

export interface RunOptions {
  /** Initially exposed (latent) individuals (default 0). */
  initialExposed?: number
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x))
}

export function effectiveBeta(config: SimulationConfig): number {
  const iv: Interventions = config.interventions
  return (
    config.beta *
    clamp01(iv.contactMultiplier) *
    clamp01(iv.distancingMultiplier) *
    (1 - clamp01(iv.isolationRate))
  )
}

export function validateConfig(config: SimulationConfig): string[] {
  const errors: string[] = []
  if (config.population <= 0) errors.push('population must be > 0')
  if (config.initialInfected < 0) errors.push('initialInfected must be >= 0')
  if (config.initialInfected > config.population) {
    errors.push('initialInfected cannot exceed population')
  }
  if (config.durationDays <= 0 || config.durationDays > 3650) {
    errors.push('durationDays must be between 1 and 3650')
  }
  if (config.beta <= 0) errors.push('beta must be > 0')
  if (config.gamma <= 0) errors.push('gamma must be > 0')
  if (config.sigma <= 0) errors.push('sigma must be > 0')
  const iv = config.interventions
  for (const [name, v] of [
    ['vaccinationCoverage', iv.vaccinationCoverage],
    ['isolationRate', iv.isolationRate],
  ] as const) {
    if (v < 0 || v > 1) errors.push(`${name} must be between 0 and 1`)
  }
  for (const [name, v] of [
    ['contactMultiplier', iv.contactMultiplier],
    ['distancingMultiplier', iv.distancingMultiplier],
  ] as const) {
    if (v <= 0 || v > 1) errors.push(`${name} must be in (0, 1]`)
  }
  return errors
}

export function runSimulation(
  config: SimulationConfig,
  options: RunOptions = {},
): SimulationResult {
  const errors = validateConfig(config)
  if (errors.length > 0) {
    throw new Error(`Invalid simulation config: ${errors.join('; ')}`)
  }

  const N = config.population
  const beta = effectiveBeta(config)
  const { gamma, sigma } = config

  const initialExposed = options.initialExposed ?? 0

  // t=0: move the vaccinated fraction of the population into R before
  // transmission begins.
  const vaccinated = Math.round(N * clamp01(config.interventions.vaccinationCoverage))
  let S = Math.max(0, N - vaccinated - initialExposed - config.initialInfected)
  let E = Math.max(0, initialExposed)
  let I = config.initialInfected
  let R = Math.max(0, N - S - E - I)

  // Round S/E/I and derive R as the residual so reported compartments
  // always sum exactly to the population.
  const toDay = (day: number, inf: number, rec: number): SimulationDay => {
    const s = Math.round(S)
    const e = Math.round(E)
    const i = Math.round(I)
    return {
      day,
      susceptible: s,
      exposed: e,
      infectious: i,
      recovered: Math.max(0, N - s - e - i),
      newInfections: inf,
      newRecoveries: rec,
    }
  }

  const series: SimulationDay[] = [toDay(0, 0, 0)]

  let peakInfectious = I
  let peakDay = 0
  let totalInfected = E + I

  for (let day = 0; day < config.durationDays; day++) {
    const infectionFlux = beta * (S / N) * I
    const progressionFlux = sigma * E
    const recoveryFlux = gamma * I

    S = Math.max(0, S - infectionFlux)
    E = Math.max(0, E + infectionFlux - progressionFlux)
    I = Math.max(0, I + progressionFlux - recoveryFlux)
    R = Math.min(N, R + recoveryFlux)
    totalInfected += infectionFlux

    if (I > peakInfectious) {
      peakInfectious = I
      peakDay = day + 1
    }

    series.push(toDay(day + 1, Math.round(infectionFlux), Math.round(recoveryFlux)))
  }

  const hasInterventions =
    config.interventions.vaccinationCoverage > 0 ||
    config.interventions.isolationRate > 0 ||
    config.interventions.contactMultiplier < 1 ||
    config.interventions.distancingMultiplier < 1

  return {
    config,
    hasInterventions,
    attackRate: N > 0 ? totalInfected / N : 0,
    peakInfectious: Math.round(peakInfectious),
    peakDay,
    totalInfected: Math.round(totalInfected),
    series,
    basicReproductionNumber: config.gamma > 0 ? config.beta / config.gamma : 0,
  }
}
