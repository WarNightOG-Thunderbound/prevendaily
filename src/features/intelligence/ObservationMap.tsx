import { useMemo } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from 'react-leaflet'
import type { DiseaseObservation } from '../../types/models'

/**
 * Interactive map of disease observations using OpenStreetMap tiles
 * (free, no API key). Observations without coordinates are excluded and
 * counted so the UI can disclose that.
 */

const STATUS_COLORS: Record<DiseaseObservation['dataStatus'], string> = {
  confirmed: '#34d399',
  provisional: '#38e0f8',
  'suspected-signal': '#fbbf24',
  modelled: '#7d92c2',
}

function locationLabel(o: DiseaseObservation): string {
  return [o.city, o.district, o.province, o.country].filter(Boolean).join(', ')
}

export function ObservationMap({
  observations,
  height = 'h-96',
}: {
  observations: DiseaseObservation[]
  height?: string
}) {
  const { plottable, unmappable } = useMemo(() => {
    const plottable = observations.filter(
      (o): o is DiseaseObservation & { latitude: number; longitude: number } =>
        o.latitude !== null && o.longitude !== null,
    )
    return { plottable, unmappable: observations.length - plottable.length }
  }, [observations])

  const center: [number, number] = plottable.length
    ? [
        plottable.reduce((s, o) => s + o.latitude, 0) / plottable.length,
        plottable.reduce((s, o) => s + o.longitude, 0) / plottable.length,
      ]
    : [20, 0]

  return (
    <div>
      <div className={`${height} w-full overflow-hidden rounded-lg`}>
        <MapContainer
          center={center}
          zoom={plottable.length ? 2 : 1}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {plottable.map((o) => (
            <CircleMarker
              key={o.id}
              center={[o.latitude, o.longitude]}
              radius={o.dataStatus === 'suspected-signal' ? 9 : 7}
              pathOptions={{
                color: STATUS_COLORS[o.dataStatus],
                fillColor: STATUS_COLORS[o.dataStatus],
                fillOpacity: 0.55,
                weight: 2,
              }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                {o.disease} — {locationLabel(o)}
              </Tooltip>
              <Popup>
                <div className="max-w-xs text-sm">
                  <p className="font-semibold text-ink-100">{o.disease}</p>
                  <p className="text-ink-300">
                    {o.pathogen ?? 'Pathogen unspecified'}
                  </p>
                  <p className="mt-1">
                    <span className="font-medium">{o.value}</span>{' '}
                    {o.unit ?? o.indicator} · {locationLabel(o)}
                  </p>
                  <p className="text-ink-400">
                    Observed {o.observationDate} · Published {o.publicationDate}
                  </p>
                  <p className="mt-1 text-ink-400">Status: {o.dataStatus}</p>
                  {o.sourceUrl && (
                    <a
                      href={o.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-accent-600 underline"
                    >
                      Source: {o.sourceId}
                    </a>
                  )}
                  {o.isDemonstrationData && (
                    <p className="mt-1 text-amber-600">Demonstration data</p>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-400">
        <Legend color={STATUS_COLORS.confirmed} label="Confirmed" />
        <Legend color={STATUS_COLORS.provisional} label="Provisional" />
        <Legend color={STATUS_COLORS['suspected-signal']} label="Suspected signal" />
        <Legend color={STATUS_COLORS.modelled} label="Modelled" />
        {unmappable > 0 && (
          <span>
            {unmappable} record{unmappable === 1 ? '' : 's'} without coordinates excluded from map.
          </span>
        )}
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  )
}
