import type { PreventionPolicy, Region, RegionDayState, SimulationEvent, SimulationRun } from '../engine/types'
import { DAY_NAMES } from '../engine/types'

/**
 * Inspector panel for the selected region — every number comes from the
 * current DaySnapshot produced by the engine.
 */
export function RegionInspector({
  region,
  state,
  run,
  activeEvents,
  policies,
  activePolicyIds,
}: {
  region: Region
  state: RegionDayState
  run: SimulationRun
  activeEvents: SimulationEvent[]
  policies?: PreventionPolicy[]
  activePolicyIds?: string[]
}) {
  const N = region.population
  const strain =
    state.modifiers.healthcareCapacityIndex !== null && state.modifiers.healthcareCapacityIndex > 0
      ? state.infectious / (state.modifiers.healthcareCapacityIndex * (N / 100_000))
      : null

  const regionEvents = activeEvents.filter(
    (ev) => ev.regionIds.length === 0 || ev.regionIds.includes(region.id),
  )

  const regionPolicies = (policies ?? []).filter(
    (p) =>
      p.enabled &&
      (activePolicyIds === undefined || activePolicyIds.includes(p.id)) &&
      (p.regionIds.length === 0 || p.regionIds.includes(region.id)),
  )

  const Row = InspectorRow

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-ink-100">
          {region.name}
          <span className="ml-2 text-xs font-normal text-ink-400">
            {region.province ? `${region.province}, ` : ''}{region.country}
          </span>
        </h3>
        <p className="mt-0.5 text-xs text-ink-500">
          Population {(N / 1_000_000).toFixed(2)}M · model: {run.disease.modelType === 'vector-host' ? 'vector-host' : 'SEIR'}
        </p>
      </div>

      <div>
        <Row label="Susceptible" value={state.susceptible.toLocaleString()} sub={`${((state.susceptible / N) * 100).toFixed(1)}%`} />
        <Row label="Exposed" value={state.exposed.toLocaleString()} />
        <Row label="Infectious" value={state.infectious.toLocaleString()} />
        {state.infectiousVectors ? (
          <Row label="Infectious vectors" value={state.infectiousVectors.toLocaleString()} />
        ) : null}
        <Row label="Recovered/immune" value={state.recovered.toLocaleString()} />
        <Row label="New cases today" value={state.newInfections.toLocaleString()} />
        <Row label="Cumulative cases" value={state.cumulativeInfections.toLocaleString()} sub={`attack rate ${(state.attackRate * 100).toFixed(2)}%`} />
        {strain !== null && (
          <Row
            label="Health system strain"
            value={`${(strain * 100).toFixed(0)}%`}
            sub="infectious vs capacity index"
          />
        )}
      </div>

      <div>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
          Active modifiers
        </h4>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {state.modifiers.betaMultiplier !== 1 && (
            <Tag label={`transmission ×${state.modifiers.betaMultiplier.toFixed(2)}`} tone="warn" />
          )}
          {state.modifiers.contactMultiplier !== 1 && (
            <Tag label={`contact ×${state.modifiers.contactMultiplier.toFixed(2)}`} />
          )}
          {state.modifiers.mobilityMultiplier !== 1 && (
            <Tag label={`mobility ×${state.modifiers.mobilityMultiplier.toFixed(2)}`} />
          )}
          {state.modifiers.vectorCapacityMultiplier !== 1 && (
            <Tag label={`vectors ×${state.modifiers.vectorCapacityMultiplier.toFixed(2)}`} />
          )}
          {state.modifiers.vaccinationCampaignActive && <Tag label="vaccination campaign" tone="good" />}
          {state.modifiers.closureActive && <Tag label="closure/distancing" tone="warn" />}
          {state.modifiers.policyActiveFraction > 0 && (
            <Tag label={`policies active ${Math.round(state.modifiers.policyActiveFraction * 100)}% of day`} tone="good" />
          )}
          {state.modifiers.healthcareCapacityIndex !== null && (
            <Tag label={`health capacity idx ${state.modifiers.healthcareCapacityIndex}`} />
          )}
          {state.modifiers.betaMultiplier === 1 &&
            state.modifiers.contactMultiplier === 1 &&
            state.modifiers.mobilityMultiplier === 1 &&
            state.modifiers.vectorCapacityMultiplier === 1 &&
            !state.modifiers.vaccinationCampaignActive &&
            !state.modifiers.closureActive &&
            state.modifiers.healthcareCapacityIndex === null && (
              <span className="text-ink-500">none</span>
            )}
        </div>
      </div>

      <div>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
          Active prevention policies
        </h4>
        {regionPolicies.length === 0 ? (
          <p className="text-xs text-ink-500">None scheduled for this region today</p>
        ) : (
          <ul className="space-y-1">
            {regionPolicies.map((p) => {
              const s = p.schedule
              const days = s.daysOfWeek && s.daysOfWeek.length > 0
                ? s.daysOfWeek.map((d) => DAY_NAMES[d]).join('/')
                : 'daily'
              return (
                <li key={p.id} className="rounded border border-sky-500/30 bg-sky-500/5 px-2 py-1 text-xs">
                  <span className="font-medium text-ink-200">{p.name}</span>
                  <span className="ml-1 text-ink-500">
                    ({days} {s.startHour ?? 0}:00–{s.endHour ?? 24}:00 · {(p.compliance * 100).toFixed(0)}% compliance)
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
          Active events here
        </h4>
        {regionEvents.length === 0 ? (
          <p className="text-xs text-ink-500">None</p>
        ) : (
          <ul className="space-y-1">
            {regionEvents.map((ev) => (
              <li key={ev.id} className="rounded border border-ink-700 bg-ink-850 px-2 py-1 text-xs">
                <span className="font-medium text-ink-200">{ev.name}</span>
                <span className="ml-1 text-ink-500">({ev.category})</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function InspectorRow({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between border-b border-ink-800 py-1.5 text-sm last:border-0">
      <span className="text-ink-400">{label}</span>
      <span className="text-right">
        <span className="font-medium tabular-nums text-ink-100">{value}</span>
        {sub && <span className="ml-1 text-xs text-ink-500">{sub}</span>}
      </span>
    </div>
  )
}

function Tag({ label, tone = 'default' }: { label: string; tone?: 'default' | 'warn' | 'good' }) {
  const cls =
    tone === 'warn'
      ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
      : tone === 'good'
        ? 'border-mint-500/40 bg-mint-500/10 text-mint-400'
        : 'border-ink-600 bg-ink-800 text-ink-300'
  return <span className={`rounded border px-1.5 py-0.5 ${cls}`}>{label}</span>
}
