import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type QueryConstraint,
} from 'firebase/firestore'
import { getDb } from './config'
import type { DiseaseObservation } from '../../types/models'

/**
 * Firestore-backed observation reads.
 *
 * Designed to match the `DiseaseObservation` model in src/types/models.ts.
 * Collection: `observations`. Document fields mirror the interface with
 * camelCase keys; `createdAt` is stored as an ISO string for simplicity on
 * Spark (no server timestamps, which require no special plan anyway, but
 * ISO strings keep reads cheap and versionable).
 *
 * Until real ingestion exists, callers should keep using the demonstration
 * repository in services/data/observations.ts.
 */

const OBSERVATIONS_COLLECTION = 'observations'

export async function fetchObservationsFromFirestore(
  maxResults = 200,
): Promise<DiseaseObservation[]> {
  const db = getDb()
  if (!db) return []

  const constraints: QueryConstraint[] = [orderBy('publicationDate', 'desc'), limit(maxResults)]
  const snap = await getDocs(query(collection(db, OBSERVATIONS_COLLECTION), ...constraints))

  return snap.docs.map((d) => {
    const data = d.data() as Omit<DiseaseObservation, 'id'>
    return { id: d.id, ...data }
  })
}

export async function fetchObservationsByDisease(
  disease: string,
  maxResults = 100,
): Promise<DiseaseObservation[]> {
  const db = getDb()
  if (!db) return []

  const q = query(
    collection(db, OBSERVATIONS_COLLECTION),
    where('disease', '==', disease),
    orderBy('publicationDate', 'desc'),
    limit(maxResults),
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => {
    const data = d.data() as Omit<DiseaseObservation, 'id'>
    return { id: d.id, ...data }
  })
}
