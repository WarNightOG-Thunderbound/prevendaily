import type { DiseaseObservation } from '../../types/models'

/**
 * Statistical signal detection — Phase 1 implementation.
 *
 * For each disease × country group we build a time series of observed
 * values per reporting period, then compare the most recent period to the
 * mean of the preceding periods. A group is flagged as a "suspected
 * signal" when the latest value exceeds the baseline mean by a configured
 * ratio AND the baseline has enough history to be meaningful.
 *
 * IMPORTANT: a flag here is a STATISTICAL ANOMALY ONLY. It is never a
 * confirmed outbreak. Results are labelled `suspected-signal` and the UI
 * must present them as such.
 *
 * This intentionally simple z-score-free ratio test is a starting point;
 * Phase 2 may replace it with a proper seasonal-adjusted CUSUM/EWMA.
 */

export interface SignalResult {
  disease: string
  country: string
  latestValue: number
  baselineMean: number
  /** latestValue / baselineMean (Infinity when baseline is 0). */
  ratio: number
  /** Number of historical periods used for the baseline. */
  baselinePeriods: number
  latestPeriod: string
}

export interface DetectionOptions {
  /** Minimum ratio of latest value to baseline mean to flag (default 2). */
  ratioThreshold?: number
  /** Minimum number of prior periods required before flagging (default 3). */
  minBaselinePeriods?: number
  /** Minimum latest value to flag — avoids noise on tiny counts (default 10). */
  minAbsoluteValue?: number
}

const DEFAULTS: Required<DetectionOptions> = {
  ratioThreshold: 2,
  minBaselinePeriods: 3,
  minAbsoluteValue: 10,
}

function periodKey(o: DiseaseObservation): string {
  return o.reportingPeriod ?? o.observationDate.slice(0, 7) // YYYY-MM
}

/**
 * Groups observations by disease+country and detects elevated latest
 * periods. Input order does not matter; output is sorted by ratio desc.
 */
export function detectSignals(
  observations: DiseaseObservation[],
  options: DetectionOptions = {},
): SignalResult[] {
  const opts = { ...DEFAULTS, ...options }

  // Build series: key = `${disease}|${country}` -> Map<period, summed value>
  const series = new Map<string, Map<string, number>>()
  const meta = new Map<string, { disease: string; country: string }>()

  for (const obs of observations) {
    // Only 'cases'-like absolute indicators are comparable over time.
    if (obs.indicator !== 'cases') continue
    const key = `${obs.disease}|${obs.country}`
    if (!series.has(key)) {
      series.set(key, new Map())
      meta.set(key, { disease: obs.disease, country: obs.country })
    }
    const period = periodKey(obs)
    const bucket = series.get(key)!
    bucket.set(period, (bucket.get(period) ?? 0) + obs.value)
  }

  const signals: SignalResult[] = []

  for (const [key, periods] of series) {
    const sorted = [...periods.entries()].sort(([a], [b]) => a.localeCompare(b))
    if (sorted.length < opts.minBaselinePeriods + 1) continue

    const latest = sorted[sorted.length - 1]!
    const baseline = sorted.slice(0, -1)
    const baselineMean =
      baseline.reduce((sum, [, v]) => sum + v, 0) / baseline.length

    if (baselineMean <= 0) continue
    if (latest[1] < opts.minAbsoluteValue) continue

    const ratio = latest[1] / baselineMean
    if (ratio >= opts.ratioThreshold) {
      const m = meta.get(key)!
      signals.push({
        disease: m.disease,
        country: m.country,
        latestValue: latest[1],
        baselineMean,
        ratio,
        baselinePeriods: baseline.length,
        latestPeriod: latest[0],
      })
    }
  }

  return signals.sort((a, b) => b.ratio - a.ratio)
}
