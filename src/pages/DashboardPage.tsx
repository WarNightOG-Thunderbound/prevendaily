import { Link } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { DemoBanner } from '../components/ui/DemoBanner'
import { EmptyState } from '../components/ui/EmptyState'
import { ObservationMap } from '../features/intelligence/ObservationMap'
import { ObservationTable } from '../features/intelligence/ObservationTable'
import { detectSignals } from '../features/intelligence/anomaly'
import { useObservations } from '../hooks/useObservations'
import { DISEASES } from '../services/data/diseases'

export function DashboardPage() {
  const { data, loading, error } = useObservations()

  const signals = detectSignals(data)
  const latestPublication = data.reduce<string | null>(
    (max, o) => (max === null || o.publicationDate > max ? o.publicationDate : max),
    null,
  )
  const countries = new Set(data.map((o) => o.country)).size
  const recent = [...data]
    .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
    .slice(0, 6)

  if (error) {
    return <EmptyState message={`Failed to load data: ${error}`} />
  }

  return (
    <div>
      <PageHeader
        title="Outbreak intelligence overview"
        description="Disease activity collected from public sources, statistical signals, and access to the transmission simulator."
        actions={
          <Link
            to="/simulator"
            className="rounded-md bg-accent-600 px-3 py-2 text-sm font-medium text-ink-950 hover:bg-accent-500"
          >
            Open simulator
          </Link>
        }
      />

      <DemoBanner />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Observations"
          value={loading ? '…' : data.length}
          hint="records in dataset"
        />
        <StatCard
          label="Countries"
          value={loading ? '…' : countries}
          hint="with reported activity"
        />
        <StatCard
          label="Suspected signals"
          value={loading ? '…' : signals.length}
          hint="statistical anomalies, not confirmed outbreaks"
          tone={signals.length > 0 ? 'warn' : 'default'}
        />
        <StatCard
          label="Latest publication"
          value={loading ? '…' : (latestPublication ?? '—')}
          hint="most recent source date"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card
          title="Emerging signals"
          subtitle="Statistical anomalies vs baseline — requires verification"
          className="lg:col-span-1"
        >
          {signals.length === 0 ? (
            <EmptyState message="No statistical signals detected in the current dataset." />
          ) : (
            <ul className="space-y-3">
              {signals.map((s) => (
                <li key={`${s.disease}|${s.country}`} className="text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-100">{s.disease}</span>
                    <StatusBadge status="suspected-signal" />
                  </div>
                  <p className="mt-0.5 text-xs text-ink-400">
                    {s.country} · latest {s.latestValue.toLocaleString()} vs baseline mean{' '}
                    {s.baselineMean.toFixed(0)} ({s.ratio.toFixed(1)}×) · period {s.latestPeriod}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/intelligence"
            className="mt-4 inline-block text-xs text-accent-400 hover:underline"
          >
            View full intelligence →
          </Link>
        </Card>

        <Card
          title="Recent reports"
          subtitle="Latest published observations"
          className="lg:col-span-2"
        >
          {loading ? (
            <p className="py-6 text-center text-sm text-ink-400">Loading…</p>
          ) : (
            <ObservationTable observations={recent} />
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Geographic distribution" className="lg:col-span-2">
          {loading ? (
            <p className="py-6 text-center text-sm text-ink-400">Loading map…</p>
          ) : (
            <ObservationMap observations={data} height="h-80" />
          )}
        </Card>
        <Card title="Tracked diseases" subtitle={`${DISEASES.length} in catalogue`}>
          <ul className="space-y-2">
            {DISEASES.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/diseases`}
                  className="block rounded-md px-2 py-1.5 text-sm text-ink-200 hover:bg-ink-800"
                >
                  <span className="font-medium">{d.name}</span>
                  <span className="ml-2 text-xs text-ink-500">{d.category}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
