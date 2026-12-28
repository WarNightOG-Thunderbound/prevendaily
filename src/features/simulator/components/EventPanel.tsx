import { useState } from 'react'
import type { SimulationEvent } from '../engine/types'
import { REGIONS } from '../engine/regions'
import { CreateEventPanel } from './CreateEventPanel'
import type { EventDraft } from '../../../services/ai/types'

function regionLabel(ids: string[]): string {
  if (ids.length === 0) return 'All regions'
  return ids.map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join(', ')
}

function eventStatus(ev: SimulationEvent, day: number): 'scheduled' | 'active' | 'completed' {
  const end = ev.durationDays !== undefined ? ev.startDay + ev.durationDays : Infinity
  if (day < ev.startDay) return 'scheduled'
  if (day < end) return 'active'
  return 'completed'
}

const STATUS_CLS = {
  scheduled: 'border-ink-600 text-ink-400',
  active: 'border-amber-400/50 bg-amber-400/10 text-amber-300',
  completed: 'border-ink-700 text-ink-500',
} as const

/**
 * Event panel: lists scheduled/active/completed scenario events and hosts
 * the CREATE EVENT flow. All events here are HYPOTHETICAL.
 */
export function EventPanel({
  events,
  currentDay,
  durationDays,
  availableRegionIds,
  onAddEvent,
  onRemoveEvent,
}: {
  events: SimulationEvent[]
  currentDay: number
  durationDays: number
  availableRegionIds: string[]
  onAddEvent: (ev: SimulationEvent, draft?: EventDraft) => void
  onRemoveEvent: (id: string) => void
}) {
  const [creating, setCreating] = useState(false)

  function handleConfirm(draft: EventDraft) {
    const ev: SimulationEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: draft.name,
      category: draft.category,
      description: draft.description,
      regionIds: draft.regionIds,
      startDay: Math.min(draft.startDay, durationDays),
      ...(draft.durationDays !== undefined ? { durationDays: draft.durationDays } : {}),
      effects: draft.effects,
      origin: 'ai-draft',
      requiresReview: false, // user reviewed & confirmed in the panel
      assumptions: draft.assumptions,
    }
    onAddEvent(ev, draft)
    setCreating(false)
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-100">
          Events <span className="text-xs font-normal text-ink-500">({events.length})</span>
        </h3>
        <button
          type="button"
          onClick={() => setCreating((c) => !c)}
          className="rounded-md bg-violet-500/90 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-400"
        >
          {creating ? 'Close' : '✦ CREATE EVENT'}
        </button>
      </div>

      {creating && (
        <div className="mb-3 rounded-md border border-violet-500/40 bg-violet-500/5 p-3">
          <CreateEventPanel
            ctx={{ availableRegionIds, durationDays, existingDiseaseIds: [] }}
            onConfirm={handleConfirm}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      {events.length === 0 && !creating && (
        <p className="text-xs text-ink-500">
          No events scheduled. Use CREATE EVENT to introduce diseases, environmental events,
          interventions, campaigns or closures — all hypothetical.
        </p>
      )}

      <ul className="space-y-2">
        {events.map((ev) => {
          const status = eventStatus(ev, currentDay)
          return (
            <li key={ev.id} className={`rounded-md border px-2.5 py-2 text-xs ${STATUS_CLS[status]}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-ink-200">{ev.name}</span>
                    <span className={`rounded border px-1 py-px text-[10px] ${STATUS_CLS[status]}`}>
                      {status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-ink-400">
                    {ev.category} · day {ev.startDay}
                    {ev.durationDays ? ` → day ${ev.startDay + ev.durationDays}` : ' → end'} · {regionLabel(ev.regionIds)}
                  </p>
                  {status === 'scheduled' && (
                    <button
                      type="button"
                      onClick={() => onRemoveEvent(ev.id)}
                      className="mt-1 text-rose-400/80 hover:text-rose-300"
                    >
                      remove
                    </button>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
