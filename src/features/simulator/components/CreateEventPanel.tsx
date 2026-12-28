import { useState } from 'react'
import { generateEvent } from '../../../services/ai/client'
import type { EventContext, EventDraft, GenerateEventResult } from '../../../services/ai/types'
import type { EventCategory, EventEffects } from '../engine/types'
import { REGIONS } from '../engine/regions'

const CATEGORIES: { value: EventCategory; label: string }[] = [
  { value: 'disease-introduction', label: 'New disease introduction' },
  { value: 'mutation', label: 'Mutation / changed transmission' },
  { value: 'environmental', label: 'Environmental event' },
  { value: 'population-movement', label: 'Population movement' },
  { value: 'healthcare-capacity', label: 'Healthcare capacity' },
  { value: 'intervention', label: 'Public-health intervention' },
  { value: 'vaccination-campaign', label: 'Vaccination campaign' },
  { value: 'closure', label: 'School / workplace closure' },
  { value: 'custom', label: 'Custom event' },
]

const EFFECT_FIELDS: { key: keyof EventEffects; label: string; step?: string }[] = [
  { key: 'betaMultiplier', label: 'Beta multiplier', step: '0.05' },
  { key: 'contactMultiplier', label: 'Contact multiplier', step: '0.05' },
  { key: 'mobilityMultiplier', label: 'Mobility multiplier', step: '0.05' },
  { key: 'vectorCapacityMultiplier', label: 'Vector capacity multiplier', step: '0.1' },
  { key: 'vaccinationFraction', label: 'Vaccination fraction (0–1)', step: '0.05' },
  { key: 'dailyExposedInflow', label: 'Daily exposed inflow', step: '10' },
  { key: 'initialInfectious', label: 'Initial infectious (one-time)', step: '10' },
  { key: 'healthcareCapacityIndex', label: 'Healthcare capacity index', step: '5' },
]

const inputCls =
  'w-full rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-sm text-ink-100 focus:border-accent-500 focus:outline-none'
const labelCls = 'mb-1 block text-[11px] font-medium text-ink-400'

/**
 * CREATE EVENT — natural-language event creation with mandatory human
 * review. AI output is schema-validated and never auto-executed.
 */
export function CreateEventPanel({
  ctx,
  onConfirm,
  onCancel,
}: {
  ctx: EventContext
  onConfirm: (draft: EventDraft) => void
  onCancel: () => void
}) {
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<GenerateEventResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<EventDraft | null>(null)

  async function handleGenerate() {
    setLoading(true)
    setError(null)
    try {
      const res = await generateEvent(prompt, ctx)
      setResult(res)
      setDraft(res.draft)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Generation failed')
    } finally {
      setLoading(false)
    }
  }

  function patch(p: Partial<EventDraft>) {
    setDraft((d) => (d ? { ...d, ...p } : d))
  }
  function patchEffect(key: keyof EventEffects, value: string) {
    setDraft((d) => {
      if (!d) return d
      const num = value === '' ? undefined : Number(value)
      const effects = { ...d.effects }
      if (num === undefined || Number.isNaN(num)) {
        delete effects[key]
      } else {
        ;(effects as Record<string, number>)[key] = num
      }
      return { ...d, effects }
    })
  }
  function toggleRegion(rid: string) {
    setDraft((d) => {
      if (!d) return d
      const has = d.regionIds.includes(rid)
      return {
        ...d,
        regionIds: has ? d.regionIds.filter((x) => x !== rid) : [...d.regionIds, rid],
      }
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <label className={labelCls} htmlFor="event-prompt">
          Describe the hypothetical event
        </label>
        <textarea
          id="event-prompt"
          rows={3}
          className={inputCls}
          placeholder='e.g. "Create a new respiratory disease originating in Lahore with moderate transmission." or "Start a vaccination campaign in Karachi."'
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading || !prompt.trim()}
            className="rounded-md bg-accent-600 px-3 py-1.5 text-sm font-medium text-ink-950 hover:bg-accent-500 disabled:opacity-50"
          >
            {loading ? 'Generating…' : 'Generate event draft'}
          </button>
          <button type="button" onClick={onCancel} className="rounded-md border border-ink-600 px-3 py-1.5 text-sm text-ink-300 hover:bg-ink-800">
            Cancel
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
      </div>

      {result && draft && (
        <div className="rounded-md border border-ink-600 bg-ink-850 p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded border px-1.5 py-0.5 font-medium ${
                result.source === 'ai'
                  ? 'border-accent-500/40 bg-accent-500/10 text-accent-400'
                  : 'border-amber-400/40 bg-amber-400/10 text-amber-400'
              }`}
            >
              {result.source === 'ai' ? 'AI-generated draft' : 'OFFLINE TEMPLATE — not AI'}
            </span>
            <span className="rounded border border-ink-600 px-1.5 py-0.5 text-ink-400">
              {draft.fictional ? 'Fictional/hypothetical' : 'Evidence-based claim'}
            </span>
            {result.note && <span className="text-ink-500">{result.note}</span>}
          </div>
          <p className="mb-3 text-xs text-ink-400">
            Review and edit every field before confirming. Nothing executes until you add it.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className={labelCls}>Event name</label>
              <input className={inputCls} value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select
                className={inputCls}
                value={draft.category}
                onChange={(e) => patch({ category: e.target.value as EventCategory })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Start day</label>
              <input
                type="number" min={0} max={ctx.durationDays} className={inputCls}
                value={draft.startDay}
                onChange={(e) => patch({ startDay: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelCls}>Duration (days, blank = rest of run)</label>
              <input
                type="number" min={1} className={inputCls}
                value={draft.durationDays ?? ''}
                onChange={(e) => patch({ durationDays: e.target.value === '' ? undefined : Number(e.target.value) })}
              />
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Description</label>
              <textarea rows={2} className={inputCls} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Regions (empty = global)</label>
              <div className="grid max-h-32 grid-cols-2 gap-1 overflow-y-auto rounded-md border border-ink-700 bg-ink-900 p-2">
                {ctx.availableRegionIds.map((rid) => {
                  const r = REGIONS.find((x) => x.id === rid)
                  if (!r) return null
                  return (
                    <label key={rid} className="flex items-center gap-1.5 text-xs text-ink-300">
                      <input
                        type="checkbox"
                        checked={draft.regionIds.includes(rid)}
                        onChange={() => toggleRegion(rid)}
                        className="accent-accent-500"
                      />
                      {r.name}, {r.country}
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Parameters affected</label>
              <div className="grid grid-cols-2 gap-2">
                {EFFECT_FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="mb-0.5 block text-[10px] text-ink-500">{f.label}</label>
                    <input
                      type="number" step={f.step} className={inputCls}
                      value={draft.effects[f.key] ?? ''}
                      onChange={(e) => patchEffect(f.key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Assumptions / evidence notes (one per line)</label>
              <textarea
                rows={2} className={inputCls}
                value={draft.assumptions.join('\n')}
                onChange={(e) => patch({ assumptions: e.target.value.split('\n').filter(Boolean) })}
              />
            </div>
            {draft.proposedDisease && (
              <div className="col-span-2 rounded-md border border-accent-500/30 bg-accent-500/5 p-2 text-xs text-ink-300">
                <span className="font-medium text-accent-400">Proposed disease:</span>{' '}
                {draft.proposedDisease.name} — {draft.proposedDisease.modelType} model,
                β={draft.proposedDisease.beta}, σ={draft.proposedDisease.sigma}, γ={draft.proposedDisease.gamma}
                . Added to the simulation's disease set when confirmed.
              </div>
            )}
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => { if (draft) onConfirm(draft) }}
              className="rounded-md bg-mint-500 px-3 py-1.5 text-sm font-medium text-ink-950 hover:bg-mint-400"
            >
              Confirm &amp; add to simulation
            </button>
            <button
              type="button"
              onClick={() => { setDraft(null); setResult(null) }}
              className="rounded-md border border-ink-600 px-3 py-1.5 text-sm text-ink-300 hover:bg-ink-800"
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
