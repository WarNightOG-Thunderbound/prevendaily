import type { SimulationRun } from './engine/types'

/**
 * Scenario comparison metrics and grounded explanations.
 *
 * Everything here is computed from actual engine output — no invented
 * numbers, no causal claims beyond what the configuration + results show.
 */

export interface RunMetrics {
  name: string
  peakInfectious: number
  peakDay: number
  finalCumulative: number
  attackRate: number
  totalRecovered: number
  totalPopulation: number
}

export function runMetrics(run: SimulationRun, name: string): RunMetrics {
  let peakInfectious = 0
  let peakDay = 0
  for (const d of run.days) {
    if (d.totals.infectious > peakInfectious) {
      peakInfectious = d.totals.infectious
      peakDay = d.day
    }
  }
  const last = run.days[run.days.length - 1]!
  const totalPopulation = run.regions.reduce((s, r) => s + r.population, 0)
  return {
    name,
    peakInfectious,
    peakDay,
    finalCumulative: last.totals.cumulativeInfections,
    attackRate: totalPopulation > 0 ? last.totals.cumulativeInfections / totalPopulation : 0,
    totalRecovered: last.totals.recovered,
    totalPopulation,
  }
}

function pctDelta(a: number, b: number): string {
  if (a === 0) return b === 0 ? '0%' : 'n/a'
  const d = ((b - a) / a) * 100
  return `${d >= 0 ? '+' : ''}${d.toFixed(0)}%`
}

/**
 * Explain the difference between a baseline run and a comparison run.
 * `other` is compared AGAINST `baseline`. Returns honest, calculation-
 * grounded bullets — what changed numerically and which configured
 * policies differ. It does NOT claim causation beyond the model.
 */
export function explainComparison(
  baseline: { name: string; run: SimulationRun },
  other: { name: string; run: SimulationRun },
): string[] {
  const b = runMetrics(baseline.run, baseline.name)
  const o = runMetrics(other.run, other.name)
  const lines: string[] = []

  lines.push(
    `"${other.name}" vs "${baseline.name}": peak infectious ${o.peakInfectious.toLocaleString()} ` +
    `(${pctDelta(b.peakInfectious, o.peakInfectious)}), attack rate ` +
    `${(o.attackRate * 100).toFixed(1)}% vs ${(b.attackRate * 100).toFixed(1)}%, ` +
    `final cumulative ${o.finalCumulative.toLocaleString()} vs ${b.finalCumulative.toLocaleString()}.`,
  )

  // Which policies exist in `other` but not baseline (by name).
  const basePolicyNames = new Set((baseline.run.config.policies ?? []).map((p) => p.name))
  const newPolicies = (other.run.config.policies ?? []).filter((p) => !basePolicyNames.has(p.name))
  const removedPolicies = (baseline.run.config.policies ?? []).filter(
    (p) => !(other.run.config.policies ?? []).some((q) => q.name === p.name),
  )

  if (newPolicies.length > 0) {
    lines.push(
      `Added policies: ${newPolicies.map((p) => `"${p.name}" (${p.target}, ${Math.round(p.compliance * 100)}% compliance)`).join(', ')}. ` +
      'These modify contact/mobility/vector channels only during their scheduled hours.',
    )
  }
  if (removedPolicies.length > 0) {
    lines.push(`Removed policies: ${removedPolicies.map((p) => `"${p.name}"`).join(', ')}.`)
  }
  if (newPolicies.length === 0 && removedPolicies.length === 0) {
    const bp = (baseline.run.config.policies ?? []).length
    const op = (other.run.config.policies ?? []).length
    if (bp !== op) {
      lines.push(`Policy count differs (${bp} vs ${op}) — check enabled/disabled states and schedules.`)
    } else {
      lines.push('Policy sets are identical by name — differences come from parameters, schedules, disease or initial conditions.')
    }
  }

  // Parameter-level differences worth surfacing.
  const bd = baseline.run.config.disease
  const od = other.run.config.disease
  if (bd.id !== od.id || bd.beta !== od.beta || bd.sigma !== od.sigma || bd.gamma !== od.gamma) {
    lines.push(
      `Disease parameters differ (${bd.name} β=${bd.beta} vs ${od.name} β=${od.beta}) — direct comparison of intervention effects is confounded.`,
    )
  }
  const bI0 = Object.values(baseline.run.config.initialInfectious).reduce((s, n) => s + n, 0)
  const oI0 = Object.values(other.run.config.initialInfectious).reduce((s, n) => s + n, 0)
  if (bI0 !== oI0) {
    lines.push(`Initial infectious differ (${bI0} vs ${oI0}) — earlier seeding changes peak timing.`)
  }
  if (baseline.run.config.durationDays !== other.run.config.durationDays) {
    lines.push(`Durations differ (${baseline.run.config.durationDays} vs ${other.run.config.durationDays} days).`)
  }

  lines.push(
    'Limitation: this is a deterministic mean-field model — results are sensitive to the stated assumptions ' +
    '(mixing, compliance, contact multipliers) and are not predictions of real outbreaks.',
  )
  return lines
}
