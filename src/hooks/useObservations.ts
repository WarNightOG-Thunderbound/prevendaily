import { useEffect, useState } from 'react'
import { getObservations, type ObservationQuery } from '../services/data/observations'
import type { DiseaseObservation } from '../types/models'

interface State {
  /** Query key that produced `data`; loading is derived from a mismatch. */
  loadedKey: string | null
  data: DiseaseObservation[]
  error: string | null
}

/**
 * Loads observations through the repository layer.
 * Currently backed by demonstration data; swap the repository
 * implementation for Firestore without changing call sites.
 */
export function useObservations(query: ObservationQuery = {}) {
  const queryKey = JSON.stringify(query)
  const [state, setState] = useState<State>({
    loadedKey: null,
    data: [],
    error: null,
  })

  useEffect(() => {
    let cancelled = false
    getObservations(JSON.parse(queryKey) as ObservationQuery)
      .then((data) => {
        if (!cancelled) {
          setState({ loadedKey: queryKey, data, error: null })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            loadedKey: queryKey,
            data: [],
            error: err instanceof Error ? err.message : 'Failed to load observations',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [queryKey])

  return {
    data: state.data,
    loading: state.loadedKey !== queryKey,
    error: state.error,
  }
}
