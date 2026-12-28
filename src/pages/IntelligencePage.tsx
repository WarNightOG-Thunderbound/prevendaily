import { useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { DemoBanner } from '../components/ui/DemoBanner'
import { EmptyState } from '../components/ui/EmptyState'
import { ObservationMap } from '../features/intelligence/ObservationMap'
import { ObservationTable } from '../features/intelligence/ObservationTable'
import { detectSignals } from '../features/intelligence/anomaly'
import { useObservations } from '../hooks/useObservations'
import { DISEASES } from '../services/data/diseases'
import type { DiseaseObservation } from '../types/models'

const STATUSES: DiseaseObservation['dataStatus'][] = [
  'confirmed',
  'provisional',
  'suspected-signal',
  'modelled',
]

const selectCls =
  'rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-sm text-ink-100 focus:border-accent-500 focus:outline-none'

export function IntelligencePage() {
  const [disease, setDisease] = useState('')
  const [country, setCountry] = useState('')
  const [status, setStatus] = useState('')
  const [since, setSince] = useState('')

  const query = useMemo(
    () => ({
      ...(disease ? { disease } : {}),
      ...(country ? { country } : {}),
      ...(status ? { dataStatus: status as DiseaseObservation['dataStatus'] } : {}),
      ...(since ? { observedSince: since } : {}),
    }),
    [disease, country, status, since],
  )

  const { data, loading, error } = useObservations(query)
  const signals = useMemo(() => detectSignals(data), [data])
  const countries = useMemo(
    () => [...new Set(data.map((o) => o.country))].sort(),
    [data],
  )

  return (
    <div>
      <PageHeader
        title="Outbreak intelligence"
        description="Reported disease activity from public sources with source attribution, observation vs publication dates, and verification status."
      />
      <DemoBanner />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-ink-400">
          Disease
          <select
            className={`${selectCls} ml-1.5`}
            value={disease}
            onChange={(e) => setDisease(e.target.value)}
          >
            <option value="">All</option>
            {[...new Set(DISEASES.map((d) => d.name))].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-400">
          Country
          <select
            className={`${selectCls} ml-1.5`}
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">All</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-400">
          Status
          <select
            className={`${selectCls} ml-1.5`}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-400">
          Observed since
          <input
            type="date"
            className={`${selectCls} ml-1.5`}
            value={since}
            onChange={(e) => setSince(e.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setDisease('')
            setCountry('')
            setStatus('')
            setSince('')
          }}
          className="rounded-md border border-ink-600 px-3 py-1.5 text-sm text-ink-300 hover:bg-ink-800"
        >
          Reset
        </button>
      </div>

      {error ? (
        <EmptyState message={`Failed to load observations: ${error}`} />
      ) : loading ? (
        <p className="py-10 text-center text-sm text-ink-400">Loading observations…</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Map" subtitle="Observations with coordinates only" className="lg:col-span-2">
              <ObservationMap observations={data} height="h-[26rem]" />
            </Card>
            <Card title="Statistical signals" subtitle="Anomalies vs baseline — not confirmed outbreaks">
              {signals.length === 0 ? (
                <EmptyState message="No signals under current filters. Signals require at least 4 reporting periods of 'cases' data." />
              ) : (
                <ul className="space-y-3">
                  {signals.map((s) => (
                    <li key={`${s.disease}|${s.country}`} className="rounded-md border border-ink-700 bg-ink-850 p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink-100">{s.disease}</span>
                        <span className="rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[11px] text-amber-400">
                          {s.ratio.toFixed(1)}× baseline
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-400">
                        {s.country} · period {s.latestPeriod} · latest {s.latestValue} vs mean {s.baselineMean.toFixed(1)} across {s.baselinePeriods} prior periods
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card title="Observations" subtitle={`${data.length} records`} className="mt-4">
            <ObservationTable observations={data} />
          </Card>
        </>
      )}
    </div>
  )
}
