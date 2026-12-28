import { Link, useNavigate } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { DemoBanner } from '../components/ui/DemoBanner'
import { EmptyState } from '../components/ui/EmptyState'
import { ObservationMap } from '../features/intelligence/ObservationMap'
import { ObservationTable } from '../features/intelligence/ObservationTable'
import { detectSignals } from '../features/intelligence/anomaly'
import { useObservations } from '../hooks/useObservations'
import { DISEASES } from '../services/data/diseases'
import { SIM_DISEASES, getSimDisease } from '../features/simulator/engine/diseases'
import type { PreventionPolicy } from '../features/simulator/engine/types'
import type { ScenarioDraft } from '../features/simulator/scenarioDraft'

const PK_REGIONS = [
  'lahore', 'karachi', 'islamabad', 'rawalpindi', 'faisalabad', 'multan',
  'peshawar', 'quetta', 'sialkot', 'hyderabad', 'sukkur', 'gwadar', 'mardan', 'bahawalpur',
]

let polSeq = 0
function mkPolicy(partial: Omit<PreventionPolicy, 'id' | 'origin' | 'enabled' | 'priority'> & { priority?: number }): PreventionPolicy {
  return {
    id: `example-pol-${++polSeq}`,
    enabled: true,
    priority: partial.priority ?? 0,
    origin: 'template',
    ...partial,
  }
}

const EXAMPLES: { title: string; blurb: string; draft: ScenarioDraft }[] = [
  {
    title: 'Respiratory outbreak in Lahore',
    blurb: 'Seasonal influenza seeded in Lahore spreading through Punjab hubs, with night-time store restrictions.',
    draft: {
      disease: { ...getSimDisease('influenza')! },
      regionIds: ['lahore', 'faisalabad', 'sialkot', 'multan', 'islamabad', 'rawalpindi'],
      originRegionId: 'lahore',
      initialInfectious: 80,
      initialExposed: 20,
      durationDays: 90,
      events: [],
      source: 'example',
      policies: [
        mkPolicy({
          name: 'Night-time store restrictions',
          description: 'Commercial stores closed 9 PM–6 AM daily.',
          category: 'closure',
          target: 'commercial-stores',
          regionIds: ['lahore'],
          startDay: 10,
          schedule: { daysOfWeek: [], startHour: 21, endHour: 6 },
          effects: { contactMultiplier: 0.5 },
          compliance: 0.85,
        }),
      ],
    },
  },
  {
    title: 'Dengue outbreak in Karachi',
    blurb: 'Vector-borne dengue in Karachi and Hyderabad with a vector-control campaign.',
    draft: {
      disease: { ...getSimDisease('dengue')! },
      regionIds: ['karachi', 'hyderabad', 'sukkur'],
      originRegionId: 'karachi',
      initialInfectious: 30,
      initialExposed: 10,
      durationDays: 120,
      events: [],
      source: 'example',
      policies: [
        mkPolicy({
          name: 'Vector control campaign',
          description: 'Larviciding and fogging reducing mosquito capacity.',
          category: 'vector-control',
          target: 'mosquito-vectors',
          regionIds: ['karachi', 'hyderabad'],
          startDay: 15,
          endDay: 90,
          schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
          effects: { vectorCapacityMultiplier: 0.45 },
          compliance: 0.8,
        }),
      ],
    },
  },
  {
    title: 'School vaccination campaign',
    blurb: 'COVID-like outbreak met with a time-limited vaccination campaign in Islamabad.',
    draft: {
      disease: { ...getSimDisease('covid19')! },
      regionIds: ['islamabad', 'rawalpindi'],
      originRegionId: 'islamabad',
      initialInfectious: 40,
      initialExposed: 15,
      durationDays: 120,
      events: [],
      source: 'example',
      policies: [
        mkPolicy({
          name: 'Vaccination campaign',
          description: 'Daily vaccination capacity targeting eligible population.',
          category: 'vaccination',
          target: 'eligible-population',
          regionIds: ['islamabad', 'rawalpindi'],
          startDay: 10,
          endDay: 70,
          schedule: { daysOfWeek: [], startHour: 8, endHour: 20 },
          effects: { vaccinationDailyCapacity: 30000, vaccinationCoverageTarget: 0.7 },
          compliance: 0.9,
        }),
      ],
    },
  },
  {
    title: 'City-wide prevention strategy',
    blurb: 'Multi-policy response across Pakistan: Friday school closures, transport limits and distancing.',
    draft: {
      disease: { ...getSimDisease('influenza')! },
      regionIds: PK_REGIONS,
      originRegionId: 'karachi',
      initialInfectious: 60,
      initialExposed: 25,
      durationDays: 120,
      events: [],
      source: 'example',
      policies: [
        mkPolicy({
          name: 'Friday school closure',
          description: 'Schools closed every Friday.',
          category: 'closure',
          target: 'schools',
          regionIds: PK_REGIONS,
          startDay: 7,
          schedule: { daysOfWeek: [5], startHour: 0, endHour: 24 },
          effects: { contactMultiplier: 0.4 },
          compliance: 0.9,
        }),
        mkPolicy({
          name: 'Transport capacity 70%',
          description: 'Public transport at reduced capacity daily.',
          category: 'capacity',
          target: 'public-transport',
          regionIds: PK_REGIONS,
          startDay: 7,
          endDay: 90,
          schedule: { daysOfWeek: [], startHour: 6, endHour: 22 },
          effects: { contactMultiplier: 0.7, mobilityMultiplier: 0.7 },
          compliance: 0.9,
        }),
        mkPolicy({
          name: 'General distancing',
          description: 'Population-level contact reduction.',
          category: 'movement',
          target: 'general-population',
          regionIds: PK_REGIONS,
          startDay: 7,
          endDay: 60,
          schedule: { daysOfWeek: [], startHour: 0, endHour: 24 },
          effects: { contactMultiplier: 0.85, mobilityMultiplier: 0.8 },
          compliance: 0.7,
        }),
      ],
    },
  },
]

export function DashboardPage() {
  const navigate = useNavigate()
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

  function openExample(draft: ScenarioDraft) {
    navigate('/simulator', { state: { draft: { ...draft, label: 'Demonstration scenario' } } })
  }

  return (
    <div>
      {/* Hero */}
      <div className="mb-6 rounded-lg border border-ink-700 bg-ink-900 px-6 py-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink-100 sm:text-3xl">
          Design better outbreak responses. Understand their consequences.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-400">
          Explore hypothetical outbreaks, create prevention strategies and discover how
          different public-health decisions can change outcomes — powered by a
          deterministic transmission model, not guesswork.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/simulator"
            className="rounded-md bg-accent-600 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-500"
          >
            Create a new outbreak scenario
          </Link>
          <Link
            to="/planner"
            className="rounded-md border border-accent-500/50 px-4 py-2 text-sm font-medium text-accent-300 hover:bg-accent-500/10"
          >
            Ask AI to build a response strategy
          </Link>
          <a
            href="#examples"
            className="rounded-md border border-ink-600 px-4 py-2 text-sm font-medium text-ink-200 hover:bg-ink-800"
          >
            Explore an example scenario
          </a>
        </div>
      </div>

      {/* Example scenarios */}
      <div id="examples" className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-400">
          Demonstration scenarios
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.title}
              type="button"
              onClick={() => openExample(ex.draft)}
              className="rounded-lg border border-ink-700 bg-ink-900 p-4 text-left transition-colors hover:border-accent-500/50 hover:bg-ink-850"
            >
              <p className="text-sm font-semibold text-ink-100">{ex.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-400">{ex.blurb}</p>
              <p className="mt-2 text-[10px] uppercase tracking-wide text-ink-500">
                Demonstration data — hypothetical
              </p>
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <EmptyState message={`Failed to load data: ${error}`} />
      ) : (
        <>
          <DemoBanner />

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Observations" value={loading ? '…' : data.length} hint="records in dataset" />
            <StatCard label="Countries" value={loading ? '…' : countries} hint="with reported activity" />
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
              <Link to="/intelligence" className="mt-4 inline-block text-xs text-accent-400 hover:underline">
                View full intelligence →
              </Link>
            </Card>

            <Card title="Recent reports" subtitle="Latest published observations" className="lg:col-span-2">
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
            <Card title="Simulatable diseases" subtitle={`${SIM_DISEASES.length} parameter sets`}>
              <ul className="space-y-2">
                {SIM_DISEASES.map((d) => (
                  <li key={d.id}>
                    <Link
                      to="/simulator"
                      className="block rounded-md px-2 py-1.5 text-sm text-ink-200 hover:bg-ink-800"
                    >
                      <span className="font-medium">{d.name}</span>
                      <span className="ml-2 text-xs text-ink-500">
                        {d.modelType === 'vector-host' ? 'vector-host model' : 'SEIR model'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card title="Tracked report diseases" subtitle={`${DISEASES.length} in intelligence catalogue`} className="mt-4">
            <ul className="flex flex-wrap gap-2">
              {DISEASES.map((d) => (
                <li key={d.id}>
                  <Link
                    to="/diseases"
                    className="block rounded-md border border-ink-700 px-2.5 py-1 text-xs text-ink-300 hover:bg-ink-800"
                  >
                    {d.name}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  )
}
