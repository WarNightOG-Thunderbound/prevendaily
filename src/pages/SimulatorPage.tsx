import { useMemo, useState, type ReactNode } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { StatCard } from '../components/ui/StatCard'
import { EmptyState } from '../components/ui/EmptyState'
import { CompartmentChart, ComparisonChart } from '../features/simulator/SimulationCharts'
import { runSimulation, validateConfig } from '../features/simulator/sir'
import { DISEASES, getDisease } from '../services/data/diseases'
import { NO_INTERVENTIONS } from '../types/models'
import type { Interventions, SimulationConfig, SimulationResult } from '../types/models'

const selectCls =
  'w-full rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-sm text-ink-100 focus:border-accent-500 focus:outline-none'
const inputCls = selectCls
const labelCls = 'mb-1 block text-xs font-medium text-ink-400'

const DEFAULT_POPULATION = 100_000
const DEFAULT_DURATION = 160

function defaultsForDisease(diseaseId: string): Pick<SimulationConfig, 'beta' | 'gamma' | 'sigma'> {
  const d = getDisease(diseaseId) ?? DISEASES[0]!
  const infectiousDays = (d.infectiousDays.min + d.infectiousDays.max) / 2
  const incubationDays = (d.incubationDays.min + d.incubationDays.max) / 2
  const gamma = 1 / infectiousDays
  const sigma = 1 / incubationDays
  const r0Mid = (d.r0Range.min + d.r0Range.max) / 2
  return { gamma, sigma, beta: r0Mid * gamma }
}

export function SimulatorPage() {
  const [diseaseId, setDiseaseId] = useState(DISEASES[0]!.id)
  const [scenarioName, setScenarioName] = useState('Baseline')
  const [population, setPopulation] = useState(DEFAULT_POPULATION)
  const [initialInfected, setInitialInfected] = useState(10)
  const [durationDays, setDurationDays] = useState(DEFAULT_DURATION)
  const [beta, setBeta] = useState(() => defaultsForDisease(DISEASES[0]!.id).beta)
  const [gamma, setGamma] = useState(() => defaultsForDisease(DISEASES[0]!.id).gamma)
  const [sigma, setSigma] = useState(() => defaultsForDisease(DISEASES[0]!.id).sigma)
  const [interventions, setInterventions] = useState<Interventions>({ ...NO_INTERVENTIONS })
  const [result, setResult] = useState<SimulationResult | null>(null)
  const [comparison, setComparison] = useState<SimulationResult[]>([])
  const [errors, setErrors] = useState<string[]>([])

  const disease = getDisease(diseaseId)!

  function applyDiseaseDefaults(id: string) {
    const d = defaultsForDisease(id)
    setBeta(d.beta)
    setGamma(d.gamma)
    setSigma(d.sigma)
  }

  function handleRun(addToComparison: boolean) {
    const config: SimulationConfig = {
      diseaseId,
      scenarioName: scenarioName.trim() || 'Scenario',
      population,
      initialInfected,
      durationDays,
      beta,
      gamma,
      sigma,
      interventions,
    }
    const validationErrors = validateConfig(config)
    if (validationErrors.length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors([])
    try {
      const res = runSimulation(config)
      setResult(res)
      if (addToComparison) {
        setComparison((prev) => {
          const next = [...prev.filter((r) => r.config.scenarioName !== res.config.scenarioName), res]
          return next.slice(0, 4)
        })
      }
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'Simulation failed'])
    }
  }

  const iv = interventions
  const setIv = (patch: Partial<Interventions>) =>
    setInterventions((prev) => ({ ...prev, ...patch }))

  const sliderCls = 'w-full accent-accent-500'

  const comparisonResults = useMemo(() => {
    const base = result && !comparison.some((r) => r === result) ? [result] : []
    return [...comparison, ...base].slice(0, 4)
  }, [comparison, result])

  return (
    <div>
      <PageHeader
        title="Outbreak simulator"
        description="Hypothetical SEIR scenario modelling. All outputs are model results for exploration — not predictions of real outbreaks."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Configuration */}
        <Card title="Scenario configuration" className="lg:col-span-1">
          <div className="space-y-4">
            <div>
              <label className={labelCls} htmlFor="disease">Disease</label>
              <select
                id="disease"
                className={selectCls}
                value={diseaseId}
                onChange={(e) => {
                  setDiseaseId(e.target.value)
                  applyDiseaseDefaults(e.target.value)
                }}
              >
                {DISEASES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-ink-500">{disease.pathogen}</p>
            </div>

            <div>
              <label className={labelCls} htmlFor="scenarioName">Scenario name</label>
              <input
                id="scenarioName"
                className={inputCls}
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="e.g. Baseline, High vaccination"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls} htmlFor="population">Population</label>
                <input
                  id="population"
                  type="number"
                  min={100}
                  className={inputCls}
                  value={population}
                  onChange={(e) => setPopulation(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="initialInfected">Initial infected</label>
                <input
                  id="initialInfected"
                  type="number"
                  min={0}
                  className={inputCls}
                  value={initialInfected}
                  onChange={(e) => setInitialInfected(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="duration">Days</label>
                <input
                  id="duration"
                  type="number"
                  min={1}
                  max={3650}
                  className={inputCls}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                />
              </div>
            </div>

            <details className="rounded-md border border-ink-700 bg-ink-850 p-3">
              <summary className="cursor-pointer text-xs font-medium text-ink-300">
                Transmission parameters (advanced)
              </summary>
              <div className="mt-3 space-y-3">
                <ParamField label={`Beta (transmission rate) — ${(beta).toFixed(3)}`}>
                  <input type="range" min={0.01} max={3} step={0.01} value={beta} onChange={(e) => setBeta(Number(e.target.value))} className={sliderCls} />
                </ParamField>
                <ParamField label={`Gamma (recovery rate) — ${(gamma).toFixed(3)}`}>
                  <input type="range" min={0.02} max={1} step={0.01} value={gamma} onChange={(e) => setGamma(Number(e.target.value))} className={sliderCls} />
                </ParamField>
                <ParamField label={`Sigma (incubation rate) — ${(sigma).toFixed(3)}`}>
                  <input type="range" min={0.02} max={1} step={0.01} value={sigma} onChange={(e) => setSigma(Number(e.target.value))} className={sliderCls} />
                </ParamField>
                <p className="text-xs text-ink-500">
                  Defaults derived from {disease.name}: R₀ ≈ {((disease.r0Range.min + disease.r0Range.max) / 2).toFixed(1)},
                  infectious {disease.infectiousDays.min}–{disease.infectiousDays.max}d,
                  incubation {disease.incubationDays.min}–{disease.incubationDays.max}d.
                </p>
              </div>
            </details>

            <fieldset className="rounded-md border border-ink-700 bg-ink-850 p-3">
              <legend className="px-1 text-xs font-medium text-ink-300">Interventions</legend>
              <div className="space-y-3">
                <ParamField label={`Vaccination coverage — ${(iv.vaccinationCoverage * 100).toFixed(0)}%`}>
                  <input type="range" min={0} max={0.95} step={0.05} value={iv.vaccinationCoverage} onChange={(e) => setIv({ vaccinationCoverage: Number(e.target.value) })} className={sliderCls} />
                </ParamField>
                <ParamField label={`Isolation of infectious — ${(iv.isolationRate * 100).toFixed(0)}%`}>
                  <input type="range" min={0} max={0.9} step={0.05} value={iv.isolationRate} onChange={(e) => setIv({ isolationRate: Number(e.target.value) })} className={sliderCls} />
                </ParamField>
                <ParamField label={`Masking / hygiene (contact ×${iv.contactMultiplier.toFixed(2)})`}>
                  <input type="range" min={0.3} max={1} step={0.05} value={iv.contactMultiplier} onChange={(e) => setIv({ contactMultiplier: Number(e.target.value) })} className={sliderCls} />
                </ParamField>
                <ParamField label={`Distancing / gathering limits (contact ×${iv.distancingMultiplier.toFixed(2)})`}>
                  <input type="range" min={0.3} max={1} step={0.05} value={iv.distancingMultiplier} onChange={(e) => setIv({ distancingMultiplier: Number(e.target.value) })} className={sliderCls} />
                </ParamField>
              </div>
            </fieldset>

            {errors.length > 0 && (
              <ul className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleRun(false)}
                className="flex-1 rounded-md bg-accent-600 px-3 py-2 text-sm font-medium text-ink-950 hover:bg-accent-500"
              >
                Run simulation
              </button>
              <button
                type="button"
                onClick={() => handleRun(true)}
                className="flex-1 rounded-md border border-ink-600 px-3 py-2 text-sm font-medium text-ink-200 hover:bg-ink-800"
              >
                Run &amp; compare
              </button>
            </div>
          </div>
        </Card>

        {/* Results */}
        <div className="space-y-4 lg:col-span-2">
          {!result ? (
            <Card>
              <EmptyState message="Configure a scenario and run the simulation. The SEIR model computes daily compartment counts; results are hypothetical model outputs." />
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Total infected" value={result.totalInfected.toLocaleString()} hint={`attack rate ${(result.attackRate * 100).toFixed(1)}%`} />
                <StatCard label="Peak infectious" value={result.peakInfectious.toLocaleString()} hint={`day ${result.peakDay}`} tone="warn" />
                <StatCard label="R₀ (beta/gamma)" value={result.basicReproductionNumber.toFixed(2)} hint="basic reproduction number" />
                <StatCard
                  label="Interventions"
                  value={result.hasInterventions ? 'Active' : 'None'}
                  hint={result.config.scenarioName}
                  tone={result.hasInterventions ? 'accent' : 'default'}
                />
              </div>

              <Card
                title="Compartment dynamics"
                subtitle={`${result.config.scenarioName} — hypothetical model output`}
              >
                <CompartmentChart result={result} />
              </Card>
            </>
          )}

          {comparisonResults.length > 0 && (
            <Card
              title="Scenario comparison"
              subtitle="Daily new infections across saved runs (hypothetical model outputs)"
              actions={
                <button
                  type="button"
                  onClick={() => setComparison([])}
                  className="text-xs text-ink-400 hover:text-ink-200"
                >
                  Clear
                </button>
              }
            >
              <ComparisonChart results={comparisonResults} />
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function ParamField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] text-ink-400">{label}</label>
      {children}
    </div>
  )
}
