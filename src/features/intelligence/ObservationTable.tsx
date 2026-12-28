import { StatusBadge } from '../../components/ui/StatusBadge'
import { getDemoSource } from '../../services/data/sampleObservations'
import type { DiseaseObservation } from '../../types/models'

function locationLabel(o: DiseaseObservation): string {
  return [o.city, o.province, o.country].filter(Boolean).join(', ') || '—'
}

export function ObservationTable({ observations }: { observations: DiseaseObservation[] }) {
  if (observations.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-ink-400">
        No observations match the current filters.
      </p>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-ink-700 text-xs uppercase tracking-wide text-ink-400">
            <th className="pb-2 pr-4 font-medium">Disease</th>
            <th className="pb-2 pr-4 font-medium">Location</th>
            <th className="pb-2 pr-4 font-medium">Value</th>
            <th className="pb-2 pr-4 font-medium">Observed</th>
            <th className="pb-2 pr-4 font-medium">Published</th>
            <th className="pb-2 pr-4 font-medium">Status</th>
            <th className="pb-2 font-medium">Source</th>
          </tr>
        </thead>
        <tbody>
          {observations.map((o) => {
            const source = getDemoSource(o.sourceId)
            return (
              <tr key={o.id} className="border-b border-ink-800 last:border-0">
                <td className="py-2.5 pr-4">
                  <div className="font-medium text-ink-100">{o.disease}</div>
                  {o.pathogen && (
                    <div className="text-xs text-ink-400">{o.pathogen}</div>
                  )}
                </td>
                <td className="py-2.5 pr-4 text-ink-300">{locationLabel(o)}</td>
                <td className="py-2.5 pr-4 tabular-nums text-ink-100">
                  {o.value.toLocaleString()}
                  {o.unit ? <span className="text-xs text-ink-400"> {o.unit}</span> : null}
                </td>
                <td className="py-2.5 pr-4 text-ink-300">{o.observationDate}</td>
                <td className="py-2.5 pr-4 text-ink-300">{o.publicationDate}</td>
                <td className="py-2.5 pr-4">
                  <StatusBadge status={o.dataStatus} />
                </td>
                <td className="py-2.5">
                  {o.sourceUrl ? (
                    <a
                      href={o.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent-400 hover:underline"
                      title={source?.name}
                    >
                      {source?.name ?? o.sourceId}
                    </a>
                  ) : (
                    <span className="text-ink-400">{source?.name ?? o.sourceId}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
