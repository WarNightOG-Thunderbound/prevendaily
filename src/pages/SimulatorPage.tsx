import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ScenarioSetup } from '../features/simulator/components/ScenarioSetup'
import { SimulationMap } from '../features/simulator/components/SimulationMap'
import { RegionInspector } from '../features/simulator/components/RegionInspector'
import { Timeline } from '../features/simulator/components/Timeline'
import type { PlaybackSpeed } from '../features/simulator/playback'
import { StatsBar } from '../features/simulator/components/StatsBar'
import { CompartmentChart, MultiRunChart, NewInfectionsChart, RegionalChart } from '../features/simulator/components/SimulationCharts'
import { EventPanel } from '../features/simulator/components/EventPanel'
import { InterventionPanel } from '../features/simulator/components/InterventionPanel'
import { PolicyPanel } from '../features/simulator/components/PolicyPanel'
import type { ScenarioDraft } from '../features/simulator/scenarioDraft'
import { runScenario } from '../features/simulator/engine/run'
import { explainComparison, runMetrics } from '../features/simulator/explain'
import { SIM_DISEASES } from '../features/simulator/engine/diseases'
import { DEFAULT_MOBILITY, REGIONS, getRegion } from '../features/simulator/engine/regions'
import type {
  PreventionPolicy,
  ScenarioConfig,
  ScheduledIntervention,
  SimDiseaseParams,
  SimulationEvent,
  SimulationRun,
} from '../features/simulator/engine/types'
import type { EventDraft } from '../services/ai/types'

const DEFAULT_DURATION = 160
const DEFAULT_REGIONS = REGIONS.filter((r) => r.country === 'Pakistan').map((r) => r.id)

export function SimulatorPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const incomingDraft = (location.state as { draft?: ScenarioDraft } | null)?.draft ?? null

  // Apply an incoming scenario draft (AI planner / overview examples) via
  // lazy initializers at mount, then clear router state so a refresh or
  // back-navigation doesn't re-apply it.
  const draft = incomingDraft
  useEffect(() => {
    if (draft) navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const draftIsCustom =
    draft && !SIM_DISEASES.some((x) => x.id === draft.disease.id) ? draft.disease : null

  // --- Scenario configuration state ---
  const [disease, setDisease] = useState<SimDiseaseParams>(() =>
    draft ? { ...draft.disease } : { ...SIM_DISEASES[0]! },
  )
  const [customDiseases, setCustomDiseases] = useState<SimDiseaseParams[]>(() =>
    draftIsCustom ? [draftIsCustom] : [],
  )
  const [regionIds, setRegionIds] = useState<string[]>(() =>
    draft?.regionIds.length ? draft.regionIds : DEFAULT_REGIONS,
  )
  const [originRegionId, setOriginRegionId] = useState(() => draft?.originRegionId ?? 'lahore')
  const [initialInfectious, setInitialInfectious] = useState(() => draft?.initialInfectious ?? 50)
  const [initialExposed, setInitialExposed] = useState(() => draft?.initialExposed ?? 0)
  const [durationDays, setDurationDays] = useState(() => draft?.durationDays ?? DEFAULT_DURATION)
  const [events, setEvents] = useState<SimulationEvent[]>(() => draft?.events ?? [])
  const [interventions, setInterventions] = useState<ScheduledIntervention[]>([])
  const [policies, setPolicies] = useState<PreventionPolicy[]>(() => draft?.policies ?? [])
  const [draftBanner, setDraftBanner] = useState<{
    label: string
    source?: string | undefined
    assumptions?: string[] | undefined
    warnings?: string[] | undefined
  } | null>(() =>
    draft
      ? {
          label: draft.label ?? 'Scenario draft loaded',
          source: draft.source,
          assumptions: draft.assumptions,
          warnings: draft.warnings,
        }
      : null,
  )

  // --- Playback state ---
  const [currentDay, setCurrentDay] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<PlaybackSpeed>(2)
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>('lahore')
  const [savedRuns, setSavedRuns] = useState<{ name: string; run: SimulationRun }[]>([])

  // --- Derived: run the deterministic engine ---
  const config = useMemo<ScenarioConfig>(
    () => ({
      disease,
      regionIds,
      durationDays,
      initialInfectious: originRegionId ? { [originRegionId]: initialInfectious } : {},
      initialExposed: originRegionId && initialExposed > 0 ? { [originRegionId]: initialExposed } : {},
      mobility: DEFAULT_MOBILITY,
      events,
      interventions,
      policies,
      startWeekday: 1,
    }),
    [disease, regionIds, durationDays, originRegionId, initialInfectious, initialExposed, events, interventions, policies],
  )

  const { run, runError } = useMemo<{ run: SimulationRun | null; runError: string | null }>(() => {
    try {
      return { run: runScenario(config), runError: null }
    } catch (e) {
      return { run: null, runError: e instanceof Error ? e.message : 'Invalid scenario' }
    }
  }, [config])

  // Reset playback when the scenario changes.
  const configKey = JSON.stringify({
    d: disease.id, beta: disease.beta, sigma: disease.sigma, gamma: disease.gamma,
    r: regionIds, o: originRegionId, i: initialInfectious, e: initialExposed,
    dur: durationDays, ev: events.map((x) => x.id), iv: interventions.map((x) => x.id),
    pol: policies.map((x) => `${x.id}:${x.enabled}:${x.startDay}:${x.endDay ?? ''}:${x.schedule.startHour ?? 0}:${x.schedule.endHour ?? 24}:${x.schedule.daysOfWeek?.join('') ?? ''}`).join(','),
  })
  const prevKey = useRef(configKey)
  useEffect(() => {
    if (prevKey.current !== configKey) {
      prevKey.current = configKey
      setCurrentDay(0)
      setPlaying(false)
    }
  }, [configKey])

  // Playback timer: `speed` = simulated days per second baseline.
  useEffect(() => {
    if (!playing || !run) return
    const msPerDay = 250 / speed
    const t = setInterval(() => {
      setCurrentDay((d) => {
        if (d >= run.days.length - 1) {
          setPlaying(false)
          return d
        }
        return d + 1
      })
    }, msPerDay)
    return () => clearInterval(t)
  }, [playing, speed, run])

  const snapshot = run?.days[Math.min(currentDay, (run?.days.length ?? 1) - 1)]
  const selectedRegion = selectedRegionId ? getRegion(selectedRegionId) : null
  const selectedState = selectedRegionId && snapshot ? snapshot.regions[selectedRegionId] : null

  function toggleRegion(id: string) {
    if (id === '__toggle_all__') {
      const all = REGIONS.map((r) => r.id)
      setRegionIds((prev) => (prev.length === all.length ? [] : all))
      return
    }
    setRegionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function handleAddEvent(ev: SimulationEvent, draft?: EventDraft) {
    // If the draft proposes a new disease, register it as a custom disease
    // and switch the scenario to it (single-pathogen model limitation).
    if (draft?.proposedDisease) {
      const pd = draft.proposedDisease
      setCustomDiseases((prev) => (prev.some((d) => d.id === pd.id) ? prev : [...prev, pd]))
      setDisease({ ...pd })
    }
    setEvents((prev) => [...prev, ev])
  }

  const allDiseases = useMemo(
    () => [...SIM_DISEASES, ...customDiseases],
    [customDiseases],
  )

  return (
    <div>
      <PageHeader
        title="Response simulator"
        description="Design a hypothetical outbreak response and watch the deterministic model play out. All outputs are hypothetical model results, not predictions."
        actions={
          <Link to="/about" className="text-xs text-ink-400 hover:text-accent-400">
            Model documentation →
          </Link>
        }
      />

      {runError && (
        <div className="mb-4 rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {runError}
        </div>
      )}

      {draftBanner && (
        <div className="mb-4 rounded-md border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <p className="font-medium text-violet-200">
              {draftBanner.label}
              {draftBanner.source && (
                <span className="ml-2 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] uppercase text-violet-300">
                  {draftBanner.source === 'ai' ? 'AI-generated — reviewed' : draftBanner.source}
                </span>
              )}
            </p>
            <button
              type="button"
              onClick={() => setDraftBanner(null)}
              className="text-xs text-violet-300/70 hover:text-violet-200"
            >
              Dismiss
            </button>
          </div>
          {draftBanner.assumptions && draftBanner.assumptions.length > 0 && (
            <ul className="mt-1.5 list-inside list-disc text-xs text-violet-200/80">
              {draftBanner.assumptions.slice(0, 4).map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          )}
          {draftBanner.warnings && draftBanner.warnings.length > 0 && (
            <ul className="mt-1.5 list-inside list-disc text-xs text-amber-300/90">
              {draftBanner.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!run || !snapshot ? (
        <EmptyState message="Configure a valid scenario to run the simulation." />
      ) : (
        <>
          <StatsBar snapshot={snapshot} run={run} day={currentDay} />

          <div className="mt-4 grid gap-4 xl:grid-cols-[300px_1fr]">
            {/* Left rail: setup + events + interventions */}
            <div className="space-y-4">
              <Card title="Scenario setup">
                <ScenarioSetup
                  disease={disease}
                  onDiseaseChange={setDisease}
                  regionIds={regionIds}
                  onToggleRegion={toggleRegion}
                  originRegionId={originRegionId}
                  onOriginChange={setOriginRegionId}
                  initialInfectious={initialInfectious}
                  onInitialInfectiousChange={setInitialInfectious}
                  initialExposed={initialExposed}
                  onInitialExposedChange={setInitialExposed}
                  durationDays={durationDays}
                  onDurationChange={setDurationDays}
                />
              </Card>

              <Card title="Disease catalogue">
                <DiseaseQuickPick
                  diseases={allDiseases}
                  currentId={disease.id}
                  onPick={(id) => {
                    const d = allDiseases.find((x) => x.id === id)
                    if (d) setDisease({ ...d })
                  }}
                />
              </Card>

              <Card>
                <EventPanel
                  events={events}
                  currentDay={currentDay}
                  durationDays={durationDays}
                  availableRegionIds={regionIds}
                  onAddEvent={handleAddEvent}
                  onRemoveEvent={(id) => setEvents((prev) => prev.filter((e) => e.id !== id))}
                />
              </Card>

              <Card title="Prevention policies" subtitle="Scheduled, targeted measures — evaluated hourly by the engine">
                <PolicyPanel
                  policies={policies}
                  durationDays={durationDays}
                  availableRegionIds={regionIds}
                  onAdd={(p) => setPolicies((prev) => [...prev, p])}
                  onUpdate={(p) => setPolicies((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
                  onRemove={(id) => setPolicies((prev) => prev.filter((x) => x.id !== id))}
                  onDuplicate={(p) => setPolicies((prev) => [
                    ...prev,
                    { ...p, id: `pol-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: `${p.name} (copy)`, enabled: false },
                  ])}
                />
              </Card>

              <Card>
                <InterventionPanel
                  interventions={interventions}
                  durationDays={durationDays}
                  availableRegionIds={regionIds}
                  onAdd={(iv) => setInterventions((prev) => [...prev, iv])}
                  onRemove={(id) => setInterventions((prev) => prev.filter((i) => i.id !== id))}
                />
              </Card>
            </div>

            {/* Main: map + inspector + timeline + charts */}
            <div className="space-y-4">
              <Card
                title="Geographic progression"
                subtitle={`Day ${currentDay} — hypothetical model output`}
              >
                <SimulationMap
                  snapshot={snapshot}
                  regions={run.regions}
                  events={events}
                  selectedRegionId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                />
                {selectedRegion && selectedState && (
                  <div className="mt-3 rounded-md border border-ink-700 bg-ink-850 p-3">
                    <RegionInspector
                      region={selectedRegion}
                      state={selectedState}
                      run={run}
                      activeEvents={events}
                      policies={policies}
                      activePolicyIds={snapshot.activePolicyIds}
                    />
                  </div>
                )}
              </Card>

              <Timeline
                day={currentDay}
                duration={run.days.length - 1}
                playing={playing}
                speed={speed}
                events={events}
                policies={policies}
                onDayChange={(d) => { setPlaying(false); setCurrentDay(d) }}
                onTogglePlay={() => {
                  if (currentDay >= run.days.length - 1) setCurrentDay(0)
                  setPlaying((p) => !p)
                }}
                onReset={() => { setPlaying(false); setCurrentDay(0) }}
                onSpeedChange={setSpeed}
              />

              <div className="grid gap-4 lg:grid-cols-3">
                <Card title="Compartments" className="lg:col-span-1">
                  <CompartmentChart run={run} currentDay={currentDay} />
                </Card>
                <Card title="New infections / day" className="lg:col-span-1">
                  <NewInfectionsChart run={run} currentDay={currentDay} />
                </Card>
                <Card title="By region" className="lg:col-span-1">
                  <RegionalChart run={run} currentDay={currentDay} />
                </Card>
              </div>

              <DayLogFeed run={run} currentDay={currentDay} />

              <Card
                title="Scenario comparison"
                subtitle="Save the current run, change parameters or add events, re-run, and compare incidence curves."
              >
                <div className="mb-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (savedRuns.length >= 4) return
                      setSavedRuns((prev) => [...prev, { name: `${disease.name} run ${prev.length + 1}`, run }])
                    }}
                    disabled={savedRuns.length >= 4}
                    className="rounded-md border border-ink-600 px-3 py-1.5 text-xs font-medium text-ink-200 hover:bg-ink-800 disabled:opacity-40"
                  >
                    Save this scenario ({savedRuns.length}/4)
                  </button>
                  {savedRuns.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSavedRuns([])}
                      className="text-xs text-ink-400 hover:text-ink-200"
                    >
                      Clear saved
                    </button>
                  )}
                </div>
                {savedRuns.length === 0 ? (
                  <p className="text-xs text-ink-500">
                    No saved scenarios yet. Save runs to compare metrics and incidence curves.
                    Tip: save a no-intervention baseline first, then add policies and save again.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <ComparisonMetricsTable runs={savedRuns} />
                    {savedRuns.length >= 2 && (
                      <ComparisonExplanation runs={savedRuns} />
                    )}
                    <MultiRunChart runs={savedRuns.map((s) => s.run)} />
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Engine-generated day log feed — honest notifications only. */
function DayLogFeed({ run, currentDay }: { run: SimulationRun; currentDay: number }) {
  const entries = useMemo(() => {
    const out: { day: number; text: string }[] = []
    for (let d = Math.max(0, currentDay - 30); d <= currentDay; d++) {
      const snap = run.days[d]
      if (!snap) continue
      for (const line of snap.log) out.push({ day: d, text: line })
    }
    return out.slice(-12).reverse()
  }, [run, currentDay])

  return (
    <Card title="Event log" subtitle="Engine-generated notifications for recent days">
      {entries.length === 0 ? (
        <p className="text-xs text-ink-500">No events yet — play the simulation or add events.</p>
      ) : (
        <ul className="space-y-1.5">
          {entries.map((e, i) => (
            <li key={`${e.day}-${i}`} className="flex gap-2 text-xs">
              <span className="w-12 shrink-0 font-mono text-ink-500">d{e.day}</span>
              <span className="text-ink-300">{e.text}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ComparisonMetricsTable({ runs }: { runs: { name: string; run: SimulationRun }[] }) {
  const metrics = runs.map((s) => runMetrics(s.run, s.name))
  const fmt = (n: number) => n.toLocaleString()
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-ink-700 text-left text-ink-400">
            <th className="pb-1.5 pr-3 font-medium">Scenario</th>
            <th className="pb-1.5 pr-3 font-medium">Peak infectious</th>
            <th className="pb-1.5 pr-3 font-medium">Peak day</th>
            <th className="pb-1.5 pr-3 font-medium">Final cumulative</th>
            <th className="pb-1.5 pr-3 font-medium">Attack rate</th>
            <th className="pb-1.5 font-medium">Recovered</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => (
            <tr key={m.name} className="border-b border-ink-800 text-ink-200">
              <td className="max-w-40 truncate py-1.5 pr-3 font-medium">{m.name}</td>
              <td className="py-1.5 pr-3">{fmt(m.peakInfectious)}</td>
              <td className="py-1.5 pr-3">{m.peakDay}</td>
              <td className="py-1.5 pr-3">{fmt(m.finalCumulative)}</td>
              <td className="py-1.5 pr-3">{(m.attackRate * 100).toFixed(1)}%</td>
              <td className="py-1.5">{fmt(m.totalRecovered)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ComparisonExplanation({ runs }: { runs: { name: string; run: SimulationRun }[] }) {
  const baseline = runs[0]!
  const lines = useMemo(
    () => runs.slice(1).flatMap((r) => explainComparison(baseline, r)),
    [runs, baseline],
  )
  return (
    <div className="rounded-md border border-ink-700 bg-ink-850 p-3">
      <p className="mb-1.5 text-xs font-semibold text-ink-200">
        What the numbers show (first saved run = baseline)
      </p>
      <ul className="list-inside list-disc space-y-1 text-[11px] leading-relaxed text-ink-400">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </div>
  )
}

function DiseaseQuickPick({
  diseases,
  currentId,
  onPick,
}: {
  diseases: SimDiseaseParams[]
  currentId: string
  onPick: (id: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {diseases.map((d) => (
        <button
          key={d.id}
          type="button"
          onClick={() => onPick(d.id)}
          className={`rounded-md border px-2 py-1 text-xs ${
            d.id === currentId
              ? 'border-accent-500 bg-accent-500/10 text-accent-300'
              : 'border-ink-600 text-ink-300 hover:bg-ink-800'
          }`}
        >
          {d.name}
        </button>
      ))}
    </div>
  )
}
