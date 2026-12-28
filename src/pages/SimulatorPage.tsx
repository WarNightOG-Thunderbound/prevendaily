import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { runScenario } from '../features/simulator/engine/run'
import { SIM_DISEASES } from '../features/simulator/engine/diseases'
import { DEFAULT_MOBILITY, REGIONS, getRegion } from '../features/simulator/engine/regions'
import type {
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
  // --- Scenario configuration state ---
  const [disease, setDisease] = useState<SimDiseaseParams>(() => ({ ...SIM_DISEASES[0]! }))
  const [customDiseases, setCustomDiseases] = useState<SimDiseaseParams[]>([])
  const [regionIds, setRegionIds] = useState<string[]>(DEFAULT_REGIONS)
  const [originRegionId, setOriginRegionId] = useState('lahore')
  const [initialInfectious, setInitialInfectious] = useState(50)
  const [initialExposed, setInitialExposed] = useState(0)
  const [durationDays, setDurationDays] = useState(DEFAULT_DURATION)
  const [events, setEvents] = useState<SimulationEvent[]>([])
  const [interventions, setInterventions] = useState<ScheduledIntervention[]>([])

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
    }),
    [disease, regionIds, durationDays, originRegionId, initialInfectious, initialExposed, events, interventions],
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
        title="Outbreak simulator"
        description="Interactive scenario simulation — deterministic SEIR/vector-host model across regions. All outputs are hypothetical model results, not predictions."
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
                    No saved scenarios yet. The chart compares total daily new infections across saved runs.
                  </p>
                ) : (
                  <MultiRunChart runs={savedRuns.map((s) => s.run)} />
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
