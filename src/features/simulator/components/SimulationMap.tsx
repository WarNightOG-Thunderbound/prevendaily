import { useMemo } from 'react'
import L from 'leaflet'
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMapEvents } from 'react-leaflet'
import type { DaySnapshot, Region, SimulationEvent } from '../engine/types'
import { BoundaryOverlay } from './BoundaryOverlay'
import { BOUNDARY_DISCLAIMER, MAP_PRESENTATION } from '../../../config/mapPresentation'

/**
 * Simulation map: one marker per region, sized by current infectious
 * prevalence and coloured by attack rate. Active events add a ring.
 * Clicking a region selects it for the inspector panel.
 */

function attackColor(rate: number): string {
  // 0 -> accent cyan, 0.5+ -> rose
  if (rate <= 0) return '#4a619c'
  if (rate < 0.005) return '#38e0f8'
  if (rate < 0.02) return '#34d399'
  if (rate < 0.1) return '#fbbf24'
  return '#fb7185'
}

export function SimulationMap({
  snapshot,
  regions,
  events,
  selectedRegionId,
  onSelectRegion,
}: {
  snapshot: DaySnapshot
  regions: Region[]
  events: SimulationEvent[]
  selectedRegionId: string | null
  onSelectRegion: (id: string | null) => void
}) {
  const activeEventsByRegion = useMemo(() => {
    const map = new Map<string, SimulationEvent[]>()
    for (const ev of events) {
      if (!snapshot.activeEventIds.includes(ev.id)) continue
      const targets = ev.regionIds.length === 0 ? regions.map((r) => r.id) : ev.regionIds
      for (const rid of targets) {
        map.set(rid, [...(map.get(rid) ?? []), ev])
      }
    }
    return map
  }, [events, snapshot.activeEventIds, regions])

  const center: [number, number] = [30.3753, 69.3451] // Pakistan centroid-ish

  return (
    <div>
      <div className="h-[28rem] w-full overflow-hidden rounded-lg border border-ink-700">
        <MapContainer
          center={center}
          zoom={5}
          scrollWheelZoom
          className="h-full w-full"
        >
          <MapClickHandler onDeselect={() => onSelectRegion(null)} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <BoundaryOverlay />
          {regions.map((r) => {
            const st = snapshot.regions[r.id]
            if (!st) return null
            const hasCases = st.infectious + st.exposed > 0
            const radius = hasCases
              ? 8 + Math.min(22, Math.sqrt(st.infectious) / 8)
              : 6
            const evs = activeEventsByRegion.get(r.id) ?? []
            return (
              <CircleMarker
                key={r.id}
                center={[r.latitude, r.longitude]}
                radius={radius}
                pathOptions={{
                  color: r.id === selectedRegionId ? '#ffffff' : attackColor(st.attackRate),
                  fillColor: attackColor(st.attackRate),
                  fillOpacity: hasCases ? 0.65 : 0.25,
                  weight: r.id === selectedRegionId ? 3.5 : evs.length > 0 ? 2.5 : 1.5,
                  dashArray: evs.length > 0 && !hasCases ? '3 3' : undefined,
                }}
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e)
                    onSelectRegion(r.id)
                  },
                }}
              >
                <Tooltip direction="top" offset={[0, -radius / 2]}>
                  <strong>{r.name}</strong>, {r.country}
                  {hasCases && ` — ${st.infectious.toLocaleString()} infectious`}
                  {evs.length > 0 && ` · ${evs.length} active event${evs.length > 1 ? 's' : ''}`}
                </Tooltip>
                <Popup>
                  <div className="text-sm">
                    <p className="font-semibold">{r.name}, {r.country}</p>
                    <p>Infectious: {st.infectious.toLocaleString()} · Exposed: {st.exposed.toLocaleString()}</p>
                    <p>Cumulative: {st.cumulativeInfections.toLocaleString()} ({(st.attackRate * 100).toFixed(2)}%)</p>
                    {evs.map((ev) => (
                      <p key={ev.id} className="text-amber-500">⚠ {ev.name}</p>
                    ))}
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}
        </MapContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4a619c]" /> No cases
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38e0f8]" /> Exposed/imported
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#fbbf24]" /> Growing
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#fb7185]" /> Widespread
        </span>
        <span className="ml-auto">Marker size ∝ infectious count · dashed ring = active event</span>
      </div>
      {MAP_PRESENTATION.showBoundaryDisclaimer && (
        <p className="mt-1.5 text-[11px] leading-snug text-ink-500">{BOUNDARY_DISCLAIMER}</p>
      )}
    </div>
  )
}

function MapClickHandler({ onDeselect }: { onDeselect: () => void }) {
  useMapEvents({ click: onDeselect })
  return null
}
