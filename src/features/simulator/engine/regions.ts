import type { MobilityLink, Region } from './types'

/**
 * Geographic regions for the simulator.
 *
 * Population figures are APPROXIMATE METROPOLITAN DEMONSTRATION DATA for
 * development — replace with official census figures before any real use.
 * Coordinates are real city centres.
 *
 * Pakistan-focused by design (primary user base), with a small set of
 * neighbouring hubs so cross-border spread scenarios are possible.
 */
export const REGIONS: Region[] = [
  // Pakistan — major metros
  { id: 'lahore', name: 'Lahore', province: 'Punjab', country: 'Pakistan', latitude: 31.5204, longitude: 74.3587, population: 13_000_000, hub: true },
  { id: 'karachi', name: 'Karachi', province: 'Sindh', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011, population: 17_000_000, hub: true },
  { id: 'islamabad', name: 'Islamabad', province: 'ICT', country: 'Pakistan', latitude: 33.6844, longitude: 73.0479, population: 1_200_000, hub: true },
  { id: 'rawalpindi', name: 'Rawalpindi', province: 'Punjab', country: 'Pakistan', latitude: 33.5651, longitude: 73.0169, population: 2_400_000 },
  { id: 'faisalabad', name: 'Faisalabad', province: 'Punjab', country: 'Pakistan', latitude: 31.4504, longitude: 73.1350, population: 3_800_000 },
  { id: 'multan', name: 'Multan', province: 'Punjab', country: 'Pakistan', latitude: 30.1575, longitude: 71.5249, population: 2_200_000 },
  { id: 'peshawar', name: 'Peshawar', province: 'KPK', country: 'Pakistan', latitude: 34.0151, longitude: 71.5249, population: 2_300_000 },
  { id: 'quetta', name: 'Quetta', province: 'Balochistan', country: 'Pakistan', latitude: 30.1798, longitude: 66.9750, population: 1_200_000 },
  { id: 'sialkot', name: 'Sialkot', province: 'Punjab', country: 'Pakistan', latitude: 32.4945, longitude: 74.5229, population: 800_000 },
  { id: 'hyderabad', name: 'Hyderabad', province: 'Sindh', country: 'Pakistan', latitude: 25.3960, longitude: 68.3578, population: 2_000_000 },
  { id: 'sukkur', name: 'Sukkur', province: 'Sindh', country: 'Pakistan', latitude: 27.7052, longitude: 68.8574, population: 600_000 },
  { id: 'gwadar', name: 'Gwadar', province: 'Balochistan', country: 'Pakistan', latitude: 25.1297, longitude: 62.3267, population: 140_000 },
  { id: 'mardan', name: 'Mardan', province: 'KPK', country: 'Pakistan', latitude: 34.1989, longitude: 72.0409, population: 600_000 },
  { id: 'bahawalpur', name: 'Bahawalpur', province: 'Punjab', country: 'Pakistan', latitude: 29.3544, longitude: 71.6910, population: 900_000 },
  // Neighbouring hubs (regional context)
  { id: 'delhi', name: 'Delhi', province: 'Delhi', country: 'India', latitude: 28.7041, longitude: 77.1025, population: 32_000_000, hub: true },
  { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', latitude: 25.2048, longitude: 55.2708, population: 3_600_000, hub: true },
  { id: 'kabul', name: 'Kabul', country: 'Afghanistan', latitude: 34.5553, longitude: 69.2075, population: 4_600_000 },
  { id: 'tashkent', name: 'Tashkent', country: 'Uzbekistan', latitude: 41.2995, longitude: 69.2401, population: 2_600_000 },
]

/**
 * Default mobility network. `mixing` is the fraction of each region's
 * population whose contacts are effectively shared per day — a coarse
 * metapopulation approximation, NOT a calibrated travel model.
 * Values are demonstration estimates; tune per scenario.
 */
export const DEFAULT_MOBILITY: MobilityLink[] = [
  { a: 'lahore', b: 'faisalabad', mixing: 0.02 },
  { a: 'lahore', b: 'sialkot', mixing: 0.015 },
  { a: 'lahore', b: 'multan', mixing: 0.01 },
  { a: 'lahore', b: 'islamabad', mixing: 0.012 },
  { a: 'karachi', b: 'hyderabad', mixing: 0.015 },
  { a: 'karachi', b: 'sukkur', mixing: 0.008 },
  { a: 'karachi', b: 'multan', mixing: 0.006 }, // Indus corridor link
  { a: 'islamabad', b: 'rawalpindi', mixing: 0.05 },
  { a: 'islamabad', b: 'peshawar', mixing: 0.008 },
  { a: 'peshawar', b: 'mardan', mixing: 0.02 },
  { a: 'quetta', b: 'gwadar', mixing: 0.005 },
  { a: 'bahawalpur', b: 'multan', mixing: 0.01 },
  { a: 'delhi', b: 'lahore', mixing: 0.004 },
  { a: 'dubai', b: 'karachi', mixing: 0.006 },
  { a: 'kabul', b: 'peshawar', mixing: 0.004 },
  { a: 'tashkent', b: 'peshawar', mixing: 0.003 },
]

export function getRegion(id: string): Region | undefined {
  return REGIONS.find((r) => r.id === id)
}

/** Regions grouped for the UI picker. */
export function regionsByCountry(): Map<string, Region[]> {
  const map = new Map<string, Region[]>()
  for (const r of REGIONS) {
    const list = map.get(r.country) ?? []
    list.push(r)
    map.set(r.country, list)
  }
  return map
}
