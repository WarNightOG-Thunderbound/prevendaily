import { useState } from 'react'
import type { RegionIntervention, ScheduledIntervention } from '../engine/types'
import { REGIONS } from '../engine/regions'

const inputCls =
  'w-full rounded-md border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-ink-100 focus:border-accent-500 focus:outline-none'

const INTERVENTION_TYPES: { key: keyof RegionIntervention; label: string; kind: 'percent' | 'multiplier' }[] = [
  { key: 'vaccinationCoverage', label: 'Vaccination coverage', kind: 'percent' },
  { key: 'isolationRate', label: 'Isolation of infectious', kind: 'percent' },
  { key: 'contactMultiplier', label: 'Contact rate multiplier', kind: 'multiplier' },
  { key: 'mobilityMultiplier', label: 'Mobility multiplier', kind: 'multiplier' },
  { key: 'vectorCapacityMultiplier', label: 'Vector capacity multiplier', kind: 'multiplier' },
]

/**
 * Intervention panel: schedule population-level interventions that modify
 * actual model parameters from their activation day.
 */
export function InterventionPanel({
  interventions,
  durationDays,
  availableRegionIds,
  onAdd,
  onRemove,
}: {
  interventions: ScheduledIntervention[]
  durationDays: number
  availableRegionIds: string[]
  onAdd: (iv: ScheduledIntervention) => void
  onRemove: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<keyof RegionIntervention>('contactMultiplier')
  const [value, setValue] = useState('0.6')
  const [startDay, setStartDay] = useState(0)
  const [scopeAll, setScopeAll] = useState(true)
  const [scopeRegion, setScopeRegion] = useState(availableRegionIds[0] ?? '')

  function submit() {
    const num = Number(value)
    if (!name.trim() || Number.isNaN(num)) return
    const pct = INTERVENTION_TYPES.find((t) => t.key === kind)!.kind === 'percent'
    const effectValue = pct ? num / 100 : num
    onAdd({
      id: `iv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      regionIds: scopeAll ? [] : scopeRegion ? [scopeRegion] : [],
      startDay: Math.min(startDay, durationDays),
      effects: { [kind]: effectValue } as RegionIntervention,
    })
    setName('')
    setOpen(false)
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-100">
          Interventions <span className="text-xs font-normal text-ink-500">({interventions.length})</span>
        </h3>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="rounded-md border border-ink-600 px-2.5 py-1 text-xs font-medium text-ink-200 hover:bg-ink-800"
        >
          {open ? 'Close' : '+ Add intervention'}
        </button>
      </div>

      {open && (
        <div className="mb-3 space-y-2 rounded-md border border-ink-600 bg-ink-850 p-3">
          <input
            className={inputCls}
            placeholder="Intervention name (e.g. Night curfew)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value as keyof RegionIntervention)}>
              {INTERVENTION_TYPES.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
            <input
              type="number" step="0.05" className={inputCls}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={INTERVENTION_TYPES.find((t) => t.key === kind)!.kind === 'percent' ? '0–100 (%)' : '0–1 multiplier'}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number" min={0} max={durationDays} className={inputCls}
              value={startDay}
              onChange={(e) => setStartDay(Number(e.target.value))}
              title="Activation day"
            />
            <select className={inputCls} value={scopeAll ? '__all' : scopeRegion} onChange={(e) => {
              if (e.target.value === '__all') { setScopeAll(true) }
              else { setScopeAll(false); setScopeRegion(e.target.value) }
            }}>
              <option value="__all">All regions</option>
              {availableRegionIds.map((rid) => {
                const r = REGIONS.find((x) => x.id === rid)
                return r ? <option key={rid} value={rid}>{r.name}</option> : null
              })}
            </select>
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!name.trim()}
            className="w-full rounded-md bg-accent-600 py-1.5 text-xs font-semibold text-ink-950 hover:bg-accent-500 disabled:opacity-50"
          >
            Schedule intervention
          </button>
        </div>
      )}

      <ul className="space-y-2">
        {interventions.map((iv) => {
          const fx = Object.entries(iv.effects)[0]
          const label = INTERVENTION_TYPES.find((t) => t.key === fx?.[0])?.label ?? fx?.[0]
          return (
            <li key={iv.id} className="flex items-start justify-between gap-2 rounded-md border border-ink-700 bg-ink-850 px-2.5 py-2 text-xs">
              <div>
                <p className="font-medium text-ink-200">{iv.name}</p>
                <p className="text-ink-400">
                  {label} = {String(fx?.[1])} · from day {iv.startDay} ·{' '}
                  {iv.regionIds.length === 0 ? 'all regions' : iv.regionIds.map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join(', ')}
                </p>
              </div>
              <button type="button" onClick={() => onRemove(iv.id)} className="text-rose-400/80 hover:text-rose-300" aria-label={`Remove ${iv.name}`}>
                ✕
              </button>
            </li>
          )
        })}
      </ul>
      {interventions.length === 0 && !open && (
        <p className="text-xs text-ink-500">No interventions scheduled.</p>
      )}
    </div>
  )
}
