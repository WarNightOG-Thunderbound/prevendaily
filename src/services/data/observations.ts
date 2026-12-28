import { DEMO_OBSERVATIONS } from './sampleObservations'
import type { DiseaseObservation } from '../../types/models'

/**
 * Observation repository.
 *
 * Phase 1: returns bundled demonstration data. The async signature and
 * filtering options are designed so a Firestore-backed implementation
 * can replace this without touching UI code (see services/firebase).
 *
 * Everything returned here is DEMONSTRATION DATA unless real ingestion
 * has been implemented — callers must respect `isDemonstrationData`.
 */
export interface ObservationQuery {
  disease?: string
  country?: string
  dataStatus?: DiseaseObservation['dataStatus']
  /** Only include records observed on/after this ISO date. */
  observedSince?: string
  includeDemonstrationData?: boolean
}

export async function getObservations(
  query: ObservationQuery = {},
): Promise<DiseaseObservation[]> {
  let results = [...DEMO_OBSERVATIONS]

  if (query.disease) results = results.filter((o) => o.disease === query.disease)
  if (query.country) results = results.filter((o) => o.country === query.country)
  if (query.dataStatus) results = results.filter((o) => o.dataStatus === query.dataStatus)
  if (query.observedSince) {
    results = results.filter((o) => o.observationDate >= query.observedSince!)
  }
  if (query.includeDemonstrationData === false) {
    results = results.filter((o) => !o.isDemonstrationData)
  }

  // Simulate async fetch latency so loading states are exercised honestly.
  await new Promise((resolve) => setTimeout(resolve, 150))
  return results
}
