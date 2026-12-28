import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { generateScenarioPlan } from '../services/ai/plannerClient'
import type { PlanResult, ScenarioPlanDraft } from '../services/ai/plannerTypes'
import { PolicyPanel } from '../features/simulator/components/PolicyPanel'
import { runScenario } from '../features/simulator/engine/run'
import { SIM_DISEASES } from '../features/simulator/engine/diseases'
import { DEFAULT_MOBILITY, REGIONS } from '../features/simulator/engine/regions'
import type { PreventionPolicy } from '../features/simulator/engine/types'
import type { ScenarioDraft } from '../features/simulator/scenarioDraft'

const ALL_REGION_IDS = REGIONS.map((r) => r.id)

const EXAMPLE_PROMPTS = [
  'Create a hypothetical influenza outbreak in Lahore. Close schools every Friday, restrict commercial stores between 9 PM and 6 AM every day, and reduce public transport capacity to 70%. Run the scenario for 60 days.',
  'Simulate a dengue outbreak in Karachi with mosquito control and compare against no intervention.',
  'Start a vaccination campaign in Islamabad for a COVID-like outbreak.',
]

const inputCls =
  'w-full rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-sm text-ink-100 focus:border-accent-500 focus:outline-none'
const labelCls = 'mb-1 block text-[11px] font-medium text-ink-400'

export function PlannerPage() {
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PlanResult | null>(null)
  const [draft, setDraft] = useState<ScenarioPlanDraft | null>(null)

  async function handleGenerate(p?: string) {
    const text = (p ?? prompt).trim()
    if (!text) return
    setLoading(true)
    setError(null)
    try {
      const res = await generateScenarioPlan(text, ALL_REGION_IDS)
      setResult(res)
      setDraft(res.draft)
      if (!p) setPrompt(text)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Planning failed')
    } finally {
      setLoading(false)
    }
  }

  // Resolve the draft's disease (catalogue id or custom params).
  const resolvedDisease = useMemo(() => {
    if (!draft) return null
    if (draft.disease) return draft.disease
    if (draft.diseaseId) {
      const found = SIM_DISEASES.find((d) => d.id === draft.diseaseId)
      if (found) return { ...found }
    }
    return { ...SIM_DISEASES[0]! }
  }, [draft])

  // Trial-run the draft through the real engine to surface config errors
  // before the user commits — the engine is the final validator.
  const trialError = useMemo(() => {
    if (!draft || !resolvedDisease) return null
    try {
      runScenario({
        disease: resolvedDisease,
        regionIds: draft.regionIds.length ? draft.regionIds : ALL_REGION_IDS,
        durationDays: draft.durationDays,
        initialInfectious: { [draft.originRegionId]: draft.initialInfectious },
        initialExposed: draft.initialExposed > 0 ? { [draft.originRegionId]: draft.initialExposed } : {},
        mobility: DEFAULT_MOBILITY,
        events: [],
        interventions: [],
        policies: draft.policies,
        startWeekday: 1,
      })
      return null
    } catch (e) {
      return e instanceof Error ? e.message : 'Scenario failed engine validation'
    }
  }, [draft, resolvedDisease])

  function patch(p: Partial<ScenarioPlanDraft>) {
    setDraft((d) => (d ? { ...d, ...p } : d))
  }

  function toggleRegion(rid: string) {
    setDraft((d) => {
      if (!d) return d
      const has = d.regionIds.includes(rid)
      const next = has ? d.regionIds.filter((x) => x !== rid) : [...d.regionIds, rid]
      return {
        ...d,
        regionIds: next,
        originRegionId: next.includes(d.originRegionId) ? d.originRegionId : next[0] ?? d.originRegionId,
      }
    })
  }

  function openInSimulator() {
    if (!draft || !resolvedDisease) return
    const scenario: ScenarioDraft = {
      disease: resolvedDisease,
      regionIds: draft.regionIds.length ? draft.regionIds : ALL_REGION_IDS,
      originRegionId: draft.originRegionId,
      initialInfectious: draft.initialInfectious,
      initialExposed: draft.initialExposed,
      durationDays: draft.durationDays,
      events: [],
      policies: draft.policies,
      label: 'AI-planned scenario',
      source: result?.source ?? 'user',
      assumptions: draft.assumptions,
      warnings: draft.warnings,
    }
    navigate('/simulator', { state: { draft: scenario } })
  }

  return (
    <div>
      <PageHeader
        title="AI response planner"
        description="Describe an outbreak and a response strategy in plain language. The AI drafts a structured scenario — you review and edit every field before the deterministic engine runs it. The AI never produces simulation numbers."
      />

      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Prompt column */}
        <Card title="Describe your scenario">
          <textarea
            rows={6}
            className={inputCls}
            placeholder='e.g. "Create a hypothetical influenza outbreak in Lahore. Close schools every Friday, restrict commercial stores between 9 PM and 6 AM every day, reduce public transport capacity to 70%, run for 60 days."'
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button
            type="button"
            onClick={() => handleGenerate()}
            disabled={loading || !prompt.trim()}
            className="mt-2 w-full rounded-md bg-accent-600 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-500 disabled:opacity-50"
          >
            {loading ? 'Planning…' : 'Generate scenario draft'}
          </button>
          {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}

          <div className="mt-4">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-400">
              Try an example
            </p>
            <div className="space-y-1.5">
              {EXAMPLE_PROMPTS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => { setPrompt(ex); handleGenerate(ex) }}
                  className="block w-full rounded-md border border-ink-700 bg-ink-850 px-2.5 py-1.5 text-left text-[11px] leading-snug text-ink-300 hover:border-accent-500/50 hover:text-ink-100"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
            If the AI backend isn&apos;t configured, an offline template planner is used and
            clearly labelled — it is not AI. The API key lives only in the Cloudflare Worker
            secret; it is never sent to the browser.
          </p>
        </Card>

        {/* Review column */}
        <div className="space-y-4">
          {!draft ? (
            <Card>
              <p className="text-sm text-ink-400">
                Your editable scenario draft will appear here for review before anything runs.
              </p>
            </Card>
          ) : (
            <>
              {result && (
                <div
                  className={`rounded-md border px-4 py-2.5 text-xs ${
                    result.source === 'ai'
                      ? 'border-accent-500/40 bg-accent-500/10 text-accent-300'
                      : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                  }`}
                >
                  {result.source === 'ai'
                    ? 'AI-generated draft — review required before simulation.'
                    : `OFFLINE TEMPLATE — not AI. ${result.note ?? ''}`}
                </div>
              )}

              {trialError && (
                <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                  Engine validation failed: {trialError}
                </div>
              )}

              {draft.clarifications && draft.clarifications.length > 0 && (
                <div className="rounded-md border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
                  <p className="mb-1 font-medium">The planner needs clarification:</p>
                  <ul className="list-inside list-disc">
                    {draft.clarifications.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}

              {/* Scalar config */}
              <Card title="Outbreak configuration">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>Disease</label>
                    <select
                      className={inputCls}
                      value={draft.diseaseId ?? (draft.disease ? '__custom' : SIM_DISEASES[0]!.id)}
                      onChange={(e) => {
                        if (e.target.value === '__custom') return
                        patch({ diseaseId: e.target.value, disease: undefined })
                      }}
                    >
                      {SIM_DISEASES.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                      {draft.disease && <option value="__custom">{draft.disease.name} (custom)</option>}
                    </select>
                    {draft.disease && (
                      <p className="mt-1 text-[10px] text-ink-500">
                        Custom pathogen: {draft.disease.modelType} model, β={draft.disease.beta}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>Origin region</label>
                    <select
                      className={inputCls}
                      value={draft.originRegionId}
                      onChange={(e) => patch({ originRegionId: e.target.value })}
                    >
                      {(draft.regionIds.length ? draft.regionIds : ALL_REGION_IDS).map((rid) => {
                        const r = REGIONS.find((x) => x.id === rid)
                        return r ? <option key={rid} value={rid}>{r.name}, {r.country}</option> : null
                      })}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Initial infectious</label>
                    <input
                      type="number" min={0} className={inputCls}
                      value={draft.initialInfectious}
                      onChange={(e) => patch({ initialInfectious: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Duration (days)</label>
                    <input
                      type="number" min={7} max={730} className={inputCls}
                      value={draft.durationDays}
                      onChange={(e) => patch({ durationDays: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <label className={labelCls}>Regions in scope</label>
                  <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto rounded-md border border-ink-700 bg-ink-900 p-2 sm:grid-cols-3">
                    {REGIONS.map((r) => (
                      <label key={r.id} className="flex items-center gap-1.5 text-xs text-ink-300">
                        <input
                          type="checkbox"
                          checked={draft.regionIds.includes(r.id)}
                          onChange={() => toggleRegion(r.id)}
                          className="accent-accent-500"
                        />
                        {r.name}
                      </label>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Policies */}
              <Card
                title="Response policies"
                subtitle="Editable — same policy engine the simulator uses"
              >
                <PolicyPanel
                  policies={draft.policies}
                  durationDays={draft.durationDays}
                  availableRegionIds={draft.regionIds.length ? draft.regionIds : ALL_REGION_IDS}
                  onAdd={(p: PreventionPolicy) => patch({ policies: [...draft.policies, p] })}
                  onUpdate={(p: PreventionPolicy) =>
                    patch({ policies: draft.policies.map((x) => (x.id === p.id ? p : x)) })
                  }
                  onRemove={(id: string) =>
                    patch({ policies: draft.policies.filter((x) => x.id !== id) })
                  }
                  onDuplicate={(p: PreventionPolicy) =>
                    patch({
                      policies: [
                        ...draft.policies,
                        { ...p, id: `pol-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: `${p.name} (copy)`, enabled: false },
                      ],
                    })
                  }
                />
              </Card>

              {/* Assumptions / warnings */}
              {(draft.assumptions.length > 0 || draft.warnings.length > 0) && (
                <Card title="Assumptions & warnings">
                  <ul className="list-inside list-disc space-y-1 text-xs text-ink-400">
                    {[...draft.assumptions, ...draft.warnings].map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </Card>
              )}

              <button
                type="button"
                onClick={openInSimulator}
                disabled={!!trialError}
                className="w-full rounded-md bg-mint-500 py-2.5 text-sm font-semibold text-ink-950 hover:bg-mint-400 disabled:opacity-50"
              >
                Open reviewed scenario in simulator →
              </button>
              <p className="text-center text-[11px] text-ink-500">
                Nothing runs until you confirm. The engine re-validates everything.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
