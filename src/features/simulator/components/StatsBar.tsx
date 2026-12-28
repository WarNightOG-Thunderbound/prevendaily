import type { DaySnapshot, SimulationRun } from '../engine/types'
import { StatCard } from '../../../components/ui/StatCard'

/** Top-line statistics for the currently displayed simulation day. */
export function StatsBar({
  snapshot,
  run,
  day,
}: {
  snapshot: DaySnapshot
  run: SimulationRun
  day: number
}) {
  const t = snapshot.totals
  const activeRegions = Object.values(snapshot.regions).filter(
    (r) => r.infectious + r.exposed + r.cumulativeInfections > 0,
  ).length

  // Crude current reproduction estimate: only meaningful early in SEIR runs.
  // We compute effective R as (new infections today) / (infectious yesterday)
  // scaled — too noisy; instead show configured R0 estimate and mark clearly.
  const rEstimate = run.initialReproductionEstimate

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <StatCard label="Infectious now" value={t.infectious.toLocaleString()} tone="danger" />
      <StatCard label="Exposed" value={t.exposed.toLocaleString()} tone="warn" />
      <StatCard
        label="Cumulative cases"
        value={t.cumulativeInfections.toLocaleString()}
        hint={`day ${day}`}
      />
      <StatCard label="Recovered" value={t.recovered.toLocaleString()} tone="good" />
      <StatCard label="Active regions" value={activeRegions} hint={`of ${run.regions.length}`} />
      <StatCard
        label="Est. R₀"
        value={rEstimate === null ? 'n/a' : rEstimate.toFixed(2)}
        hint={
          rEstimate === null
            ? 'vector-host: see limitations'
            : 'β/γ at baseline params'
        }
        tone="accent"
      />
    </div>
  )
}
