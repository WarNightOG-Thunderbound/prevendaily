/**
 * Map boundary presentation configuration.
 *
 * The base layer is OpenStreetMap, which renders de-facto boundaries and
 * place labels. This file is the single, editable place to adjust how
 * disputed territories are *presented* without altering coordinates,
 * simulation logic, or underlying data.
 *
 * Presentation policy (team decision, Dec 2026):
 * - Palestine is labelled "Palestine" in our UI copy and event/scenario
 *   pickers; we do not relabel OSM tiles.
 * - Pakistani-administered Kashmir is treated as part of Pakistan for
 *   scenario selection; Indian-administered Kashmir is not offered as a
 *   separate sim region (no boundary claim is asserted either way).
 * - Disputed areas are NOT shown as settled international boundaries.
 *
 * To override boundary rendering (e.g. drop-in GeoJSON of preferred
 * boundaries), set `boundaryOverlayUrl` to a same-origin or CORS-enabled
 * GeoJSON FeatureCollection URL. Keep it separate from simulation data.
 */
export const MAP_PRESENTATION = {
  /** Label used for Palestine in UI pickers and copy. */
  palestineLabel: 'Palestine',
  /** Whether disputed-boundary disclaimer is shown near the map. */
  showBoundaryDisclaimer: true,
  /**
   * Optional GeoJSON overlay URL for preferred boundaries.
   * null = rely on OSM base layer only.
   */
  boundaryOverlayUrl: null as string | null,
  /** Attribution text shown when an overlay is active. */
  boundaryOverlayAttribution: 'Custom boundary overlay — for presentation only; not an official boundary dataset.',
} as const

export const BOUNDARY_DISCLAIMER =
  'Boundary presentation follows OpenStreetMap de-facto rendering with team-selected labels. ' +
  'Disputed territories are not represented as internationally settled.'
