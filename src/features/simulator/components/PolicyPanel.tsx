import { useMemo, useState } from 'react'
import type {
  PolicyCategory,
  PolicyEffects,
  PolicyTarget,
  PreventionPolicy,
} from '../engine/types'
import { DAY_NAMES } from '../engine/types'
import { REGIONS } from '../engine/regions'

const inputCls =
  'w-full rounded-md border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-ink-100 focus:border-accent-500 focus:outline-none'
const labelCls = 'mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-400'

interface TargetSpec {
  label: string
  category: PolicyCategory
  /** Which effect inputs to show. */
  fields: ('contact' | 'mobility' | 'vector' | 'isolation' | 'vaccination')[]
  hint: string
}

const TARGETS: Record<PolicyTarget, TargetSpec> = {
  'general-population': {
    label: 'General population',
    category: 'custom',
    fields: ['contact', 'mobility', 'isolation'],
    hint: 'Broad measures affecting all contacts in scope (e.g. curfew, gathering limits).',
  },
  'commercial-stores': {
    label: 'Commercial stores',
    category: 'closure',
    fields: ['contact'],
    hint: 'Retail hour restrictions. Modelled as reduced contact rate during active hours.',
  },
  schools: {
    label: 'Schools',
    category: 'closure',
    fields: ['contact'],
    hint: 'School closures. Modelled as reduced contact rate on scheduled days/hours.',
  },
  'public-transport': {
    label: 'Public transport',
    category: 'capacity',
    fields: ['contact', 'mobility'],
    hint: 'Capacity limits. Modelled as reduced contacts and inter-region mobility.',
  },
  'eligible-population': {
    label: 'Eligible population (vaccination)',
    category: 'vaccination',
    fields: ['vaccination'],
    hint: 'Vaccination campaign: fixed daily capacity up to a coverage target.',
  },
  'mosquito-vectors': {
    label: 'Mosquito vectors',
    category: 'vector-control',
    fields: ['vector'],
    hint: 'Vector control (larviciding, fogging). Reduces vector carrying capacity.',
  },
  healthcare: {
    label: 'Healthcare capacity',
    category: 'healthcare',
    fields: ['contact'],
    hint: 'Surge/strain scenario. Note: this model does not compute mortality or admissions — effects are limited to contact proxies.',
  },
  custom: {
    label: 'Custom',
    category: 'custom',
    fields: ['contact', 'mobility', 'vector', 'isolation'],
    hint: 'Free-form policy — set any supported effect channels.',
  },
}

const TARGET_ORDER: PolicyTarget[] = [
  'general-population',
  'commercial-stores',
  'schools',
  'public-transport',
  'eligible-population',
  'mosquito-vectors',
  'healthcare',
  'custom',
]

function hourLabel(h: number): string {
  const hh = h % 24
  const ampm = hh < 12 ? 'AM' : 'PM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:00 ${ampm}`
}

function scheduleSummary(p: PreventionPolicy): string {
  const s = p.schedule
  const days = s.daysOfWeek && s.daysOfWeek.length > 0
    ? s.daysOfWeek.map((d) => DAY_NAMES[d]).join('/')
    : 'daily'
  const sh = s.startHour ?? 0
  const eh = s.endHour ?? 24
  const hrs = sh === 0 && eh === 24 ? 'all day' : `${hourLabel(sh)}–${hourLabel(eh % 24)}`
  return `${days} ${hrs}`
}

function effectSummary(p: PreventionPolicy): string {
  const e = p.effects
  const parts: string[] = []
  if (e.contactMultiplier !== undefined) parts.push(`contact ×${e.contactMultiplier}`)
  if (e.mobilityMultiplier !== undefined) parts.push(`mobility ×${e.mobilityMultiplier}`)
  if (e.vectorCapacityMultiplier !== undefined) parts.push(`vectors ×${e.vectorCapacityMultiplier}`)
  if (e.isolationRate !== undefined) parts.push(`isolation ${(e.isolationRate * 100).toFixed(0)}%`)
  if (e.vaccinationDailyCapacity !== undefined)
    parts.push(`${e.vaccinationDailyCapacity.toLocaleString()}/day`)
  if (e.vaccinationCoverageTarget !== undefined)
    parts.push(`up to ${(e.vaccinationCoverageTarget * 100).toFixed(0)}%`)
  return parts.join(' · ') || 'no numeric effects'
}

interface Draft {
  name: string
  description: string
  target: PolicyTarget
  regionIds: string[]
  allRegions: boolean
  startDay: number
  endDay: string // '' = run duration
  daysOfWeek: number[]
  startHour: number
  endHour: number
  contactMultiplier: string
  mobilityMultiplier: string
  vectorCapacityMultiplier: string
  isolationRate: string
  vacCapacity: string
  vacCoverage: string
  compliance: number
}

function emptyDraft(): Draft {
  return {
    name: '',
    description: '',
    target: 'commercial-stores',
    regionIds: [],
    allRegions: false,
    startDay: 0,
    endDay: '',
    daysOfWeek: [],
    startHour: 21,
    endHour: 6,
    contactMultiplier: '0.5',
    mobilityMultiplier: '0.7',
    vectorCapacityMultiplier: '0.5',
    isolationRate: '0.3',
    vacCapacity: '10000',
    vacCoverage: '50',
    compliance: 0.8,
  }
}

function draftToPolicy(d: Draft, durationDays: number): PreventionPolicy | null {
  if (!d.name.trim()) return null
  const spec = TARGETS[d.target]
  const effects: PolicyEffects = {}
  const num = (s: string) => {
    const v = Number(s)
    return Number.isFinite(v) ? v : undefined
  }
  if (spec.fields.includes('contact')) {
    const v = num(d.contactMultiplier)
    if (v !== undefined) effects.contactMultiplier = v
  }
  if (spec.fields.includes('mobility')) {
    const v = num(d.mobilityMultiplier)
    if (v !== undefined) effects.mobilityMultiplier = v
  }
  if (spec.fields.includes('vector')) {
    const v = num(d.vectorCapacityMultiplier)
    if (v !== undefined) effects.vectorCapacityMultiplier = v
  }
  if (spec.fields.includes('isolation')) {
    const v = num(d.isolationRate)
    if (v !== undefined) effects.isolationRate = v / 100
  }
  if (spec.fields.includes('vaccination')) {
    const cap = num(d.vacCapacity)
    const cov = num(d.vacCoverage)
    if (cap !== undefined) effects.vaccinationDailyCapacity = cap
    if (cov !== undefined) effects.vaccinationCoverageTarget = cov / 100
  }
  const endDay = d.endDay.trim() === '' ? undefined : Math.min(Number(d.endDay), durationDays + 1)
  return {
    id: `pol-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: d.name.trim(),
    description: d.description.trim(),
    category: spec.category,
    target: d.target,
    regionIds: d.allRegions ? [] : d.regionIds,
    startDay: Math.max(0, Math.min(d.startDay, durationDays)),
    ...(endDay !== undefined && endDay > (d.startDay) ? { endDay } : {}),
    schedule: {
      ...(d.daysOfWeek.length > 0 ? { daysOfWeek: d.daysOfWeek } : {}),
      startHour: d.startHour,
      endHour: d.endHour,
    },
    effects,
    compliance: d.compliance,
    priority: 0,
    enabled: true,
    origin: 'user',
  }
}

function policyToDraft(p: PreventionPolicy): Draft {
  const e = p.effects
  return {
    name: p.name,
    description: p.description,
    target: p.target,
    regionIds: p.regionIds,
    allRegions: p.regionIds.length === 0,
    startDay: p.startDay,
    endDay: p.endDay !== undefined ? String(p.endDay) : '',
    daysOfWeek: p.schedule.daysOfWeek ?? [],
    startHour: p.schedule.startHour ?? 0,
    endHour: p.schedule.endHour ?? 24,
    contactMultiplier: e.contactMultiplier !== undefined ? String(e.contactMultiplier) : '1',
    mobilityMultiplier: e.mobilityMultiplier !== undefined ? String(e.mobilityMultiplier) : '1',
    vectorCapacityMultiplier: e.vectorCapacityMultiplier !== undefined ? String(e.vectorCapacityMultiplier) : '1',
    isolationRate: e.isolationRate !== undefined ? String(e.isolationRate * 100) : '0',
    vacCapacity: e.vaccinationDailyCapacity !== undefined ? String(e.vaccinationDailyCapacity) : '10000',
    vacCoverage: e.vaccinationCoverageTarget !== undefined ? String(e.vaccinationCoverageTarget * 100) : '50',
    compliance: p.compliance,
  }
}

/**
 * Prevention policy builder: scheduled, targeted, recurring policies.
 * Policies are evaluated at hourly resolution by the engine — overnight
 * windows (e.g. 21:00–06:00) and weekday schedules are honoured exactly.
 */
export function PolicyPanel({
  policies,
  durationDays,
  availableRegionIds,
  onAdd,
  onUpdate,
  onRemove,
  onDuplicate,
}: {
  policies: PreventionPolicy[]
  durationDays: number
  availableRegionIds: string[]
  onAdd: (p: PreventionPolicy) => void
  onUpdate: (p: PreventionPolicy) => void
  onRemove: (id: string) => void
  onDuplicate: (p: PreventionPolicy) => void
}) {
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)

  const overnight = draft.endHour <= draft.startHour
  const regionOptions = useMemo(
    () => REGIONS.filter((r) => availableRegionIds.includes(r.id)),
    [availableRegionIds],
  )
  const spec = TARGETS[draft.target]

  function startNew() {
    setEditingId(null)
    setDraft(emptyDraft())
    setOpen(true)
  }

  function startEdit(p: PreventionPolicy) {
    setEditingId(p.id)
    setDraft(policyToDraft(p))
    setOpen(true)
  }

  function submit() {
    const p = draftToPolicy(draft, durationDays)
    if (!p) return
    if (editingId) {
      onUpdate({ ...p, id: editingId })
    } else {
      onAdd(p)
    }
    setOpen(false)
    setEditingId(null)
  }

  function toggleDow(d: number) {
    setDraft((prev) => ({
      ...prev,
      daysOfWeek: prev.daysOfWeek.includes(d)
        ? prev.daysOfWeek.filter((x) => x !== d)
        : [...prev.daysOfWeek, d].sort(),
    }))
  }

  function toggleRegion(rid: string) {
    setDraft((prev) => ({
      ...prev,
      regionIds: prev.regionIds.includes(rid)
        ? prev.regionIds.filter((x) => x !== rid)
        : [...prev.regionIds, rid],
    }))
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-100">
          Prevention policies{' '}
          <span className="text-xs font-normal text-ink-500">({policies.length})</span>
        </h3>
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : startNew())}
          className="rounded-md border border-ink-600 px-2.5 py-1 text-xs font-medium text-ink-200 hover:bg-ink-800"
        >
          {open ? 'Close' : '+ New policy'}
        </button>
      </div>

      {open && (
        <div className="mb-3 space-y-3 rounded-md border border-ink-600 bg-ink-850 p-3">
          <div>
            <label className={labelCls}>Policy name</label>
            <input
              className={inputCls}
              placeholder="e.g. Night-time store restrictions"
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <input
              className={inputCls}
              placeholder="What does this policy represent?"
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
          </div>

          <div>
            <label className={labelCls}>Target</label>
            <select
              className={inputCls}
              value={draft.target}
              onChange={(e) => setDraft((d) => ({ ...d, target: e.target.value as PolicyTarget }))}
            >
              {TARGET_ORDER.map((t) => (
                <option key={t} value={t}>{TARGETS[t].label}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-ink-500">{spec.hint}</p>
          </div>

          {/* Geographic scope */}
          <div>
            <label className={labelCls}>Geographic scope</label>
            <label className="mb-1.5 flex items-center gap-2 text-xs text-ink-300">
              <input
                type="checkbox"
                checked={draft.allRegions}
                onChange={(e) => setDraft((d) => ({ ...d, allRegions: e.target.checked }))}
              />
              All simulated regions
            </label>
            {!draft.allRegions && (
              <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto rounded-md border border-ink-700 p-2">
                {regionOptions.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleRegion(r.id)}
                    className={`rounded px-2 py-0.5 text-[11px] ${
                      draft.regionIds.includes(r.id)
                        ? 'bg-accent-600/20 text-accent-300'
                        : 'bg-ink-800 text-ink-400 hover:text-ink-200'
                    }`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Schedule */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Start day</label>
              <input
                type="number" min={0} max={durationDays} className={inputCls}
                value={draft.startDay}
                onChange={(e) => setDraft((d) => ({ ...d, startDay: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={labelCls}>End day (blank = run end)</label>
              <input
                type="number" min={0} max={durationDays + 1} className={inputCls}
                value={draft.endDay}
                placeholder={`${durationDays + 1}`}
                onChange={(e) => setDraft((d) => ({ ...d, endDay: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>
              Days of week {draft.daysOfWeek.length === 0 && <span className="normal-case text-ink-500">(none selected = every day)</span>}
            </label>
            <div className="flex gap-1">
              {DAY_NAMES.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleDow(i)}
                  className={`flex-1 rounded px-1 py-1 text-[10px] font-medium ${
                    draft.daysOfWeek.includes(i)
                      ? 'bg-accent-600 text-ink-950'
                      : 'bg-ink-800 text-ink-400 hover:text-ink-200'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Active from (hour)</label>
              <select
                className={inputCls}
                value={draft.startHour}
                onChange={(e) => setDraft((d) => ({ ...d, startHour: Number(e.target.value) }))}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>{hourLabel(h)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Active until (hour)</label>
              <select
                className={inputCls}
                value={draft.endHour}
                onChange={(e) => setDraft((d) => ({ ...d, endHour: Number(e.target.value) }))}
              >
                {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>{h === 24 ? 'Midnight (24:00)' : hourLabel(h)}</option>
                ))}
              </select>
            </div>
          </div>
          {overnight && (
            <p className="rounded border border-accent-500/30 bg-accent-500/10 px-2 py-1 text-[11px] text-accent-300">
              Overnight schedule — the policy wraps past midnight (e.g. 9 PM → 6 AM).
            </p>
          )}

          {/* Effects */}
          <div className="space-y-2 rounded-md border border-ink-700 p-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Effects</p>
            {spec.fields.includes('contact') && (
              <NumberField
                label="Contact rate multiplier (0.05–1.5)"
                value={draft.contactMultiplier}
                onChange={(v) => setDraft((d) => ({ ...d, contactMultiplier: v }))}
              />
            )}
            {spec.fields.includes('mobility') && (
              <NumberField
                label="Mobility multiplier (0.05–1.5)"
                value={draft.mobilityMultiplier}
                onChange={(v) => setDraft((d) => ({ ...d, mobilityMultiplier: v }))}
              />
            )}
            {spec.fields.includes('vector') && (
              <NumberField
                label="Vector capacity multiplier (0.05–1.5)"
                value={draft.vectorCapacityMultiplier}
                onChange={(v) => setDraft((d) => ({ ...d, vectorCapacityMultiplier: v }))}
              />
            )}
            {spec.fields.includes('isolation') && (
              <NumberField
                label="Isolation of infectious (%)"
                value={draft.isolationRate}
                onChange={(v) => setDraft((d) => ({ ...d, isolationRate: v }))}
              />
            )}
            {spec.fields.includes('vaccination') && (
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="Daily vaccination capacity (persons)"
                  value={draft.vacCapacity}
                  onChange={(v) => setDraft((d) => ({ ...d, vacCapacity: v }))}
                />
                <NumberField
                  label="Coverage target (%)"
                  value={draft.vacCoverage}
                  onChange={(v) => setDraft((d) => ({ ...d, vacCoverage: v }))}
                />
              </div>
            )}
            <div>
              <label className={labelCls}>
                Assumed compliance: {Math.round(draft.compliance * 100)}%
              </label>
              <input
                type="range" min={0} max={1} step={0.05}
                value={draft.compliance}
                onChange={(e) => setDraft((d) => ({ ...d, compliance: Number(e.target.value) }))}
                className="w-full accent-accent-500"
              />
              <p className="text-[10px] text-ink-500">
                Fraction of the target population assumed to follow the policy.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={!draft.name.trim()}
            className="w-full rounded-md bg-accent-600 py-1.5 text-xs font-semibold text-ink-950 hover:bg-accent-500 disabled:opacity-50"
          >
            {editingId ? 'Save changes' : 'Add policy'}
          </button>
        </div>
      )}

      <ul className="space-y-2">
        {policies.map((p) => (
          <li
            key={p.id}
            className={`rounded-md border px-2.5 py-2 text-xs ${
              p.enabled ? 'border-ink-700 bg-ink-850' : 'border-ink-800 bg-ink-900 opacity-60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-ink-200">
                  {p.name}
                  {p.origin === 'ai-draft' && (
                    <span className="ml-1.5 rounded bg-violet-500/20 px-1 py-0.5 text-[9px] uppercase text-violet-300">AI</span>
                  )}
                </p>
                <p className="text-ink-400">
                  {TARGETS[p.target]?.label ?? p.target} · {scheduleSummary(p)} · days {p.startDay}
                  {p.endDay !== undefined ? `–${p.endDay}` : '+run'} · {Math.round(p.compliance * 100)}% compliance
                </p>
                <p className="text-ink-500">
                  {effectSummary(p)} ·{' '}
                  {p.regionIds.length === 0
                    ? 'all regions'
                    : p.regionIds.map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join(', ')}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => onUpdate({ ...p, enabled: !p.enabled })}
                  className="rounded px-1.5 py-0.5 text-[10px] text-ink-400 hover:bg-ink-800"
                  title={p.enabled ? 'Pause policy' : 'Enable policy'}
                >
                  {p.enabled ? '⏸' : '▶'}
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(p)}
                  className="rounded px-1.5 py-0.5 text-[10px] text-ink-400 hover:bg-ink-800"
                  title="Duplicate"
                >
                  ⧉
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="rounded px-1.5 py-0.5 text-[10px] text-ink-400 hover:bg-ink-800"
                  title="Edit"
                >
                  ✎
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(p.id)}
                  className="rounded px-1.5 py-0.5 text-[10px] text-rose-400/80 hover:bg-ink-800"
                  title="Remove"
                >
                  ✕
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {policies.length === 0 && !open && (
        <p className="text-xs text-ink-500">
          No policies yet. Policies can schedule recurring, targeted measures —
          evaluated hourly by the engine.
        </p>
      )}
    </div>
  )
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <input
        type="number" step="0.05" className={inputCls}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
