import { useEffect, useState } from 'react'
import L from 'leaflet'
import { GeoJSON, useMap } from 'react-leaflet'
import type { FeatureCollection } from 'geojson'
import { MAP_PRESENTATION } from '../../../config/mapPresentation'

/**
 * Optional boundary overlay driven by `mapPresentation.boundaryOverlayUrl`.
 * Renders nothing when unconfigured. Fails silently (console warn) — the
 * base OSM layer remains the source of truth for coordinates.
 */
export function BoundaryOverlay() {
  const url = MAP_PRESENTATION.boundaryOverlayUrl
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null)
  const map = useMap()

  useEffect(() => {
    if (!url) return
    let cancelled = false
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<FeatureCollection>
      })
      .then((gj) => {
        if (!cancelled) setGeojson(gj)
      })
      .catch((e) => console.warn('Boundary overlay failed to load:', e))
    return () => {
      cancelled = true
    }
  }, [url])

  useEffect(() => {
    if (!geojson) return
    // Fit bounds to overlay once loaded.
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const layer = L.geoJSON(geojson as any)
      map.fitBounds(layer.getBounds(), { padding: [20, 20] })
    } catch {
      /* non-fatal */
    }
  }, [geojson, map])

  if (!geojson) return null
  return (
    <GeoJSON
      data={geojson}
      style={{ color: '#7d92c2', weight: 1.5, fillOpacity: 0, dashArray: '4 4' }}
    />
  )
}
