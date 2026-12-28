import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SimulationRun } from '../engine/types'

const tooltipStyle = {
  background: '#1a2a47',
  border: '1px solid #33477a',
  fontSize: 12,
} as const

/**
 * Charts are driven by the same precomputed run; `currentDay` slices the
 * series so visuals advance with the timeline.
 */
export function CompartmentChart({ run, currentDay }: { run: SimulationRun; currentDay: number }) {
  const data = run.days.slice(0, currentDay + 1).map((d) => ({
    day: d.day,
    Susceptible: d.totals.susceptible,
    Exposed: d.totals.exposed,
    Infectious: d.totals.infectious,
    Recovered: d.totals.recovered,
  }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#24375c" strokeDasharray="3 3" />
        <XAxis dataKey="day" stroke="#7d92c2" fontSize={11} />
        <YAxis stroke="#7d92c2" fontSize={11} width={52} tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `Day ${d}`} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Area type="monotone" dataKey="Susceptible" stackId="1" stroke="#4a619c" fill="#4a619c" fillOpacity={0.6} isAnimationActive={false} />
        <Area type="monotone" dataKey="Exposed" stackId="1" stroke="#fbbf24" fill="#fbbf24" fillOpacity={0.7} isAnimationActive={false} />
        <Area type="monotone" dataKey="Infectious" stackId="1" stroke="#fb7185" fill="#fb7185" fillOpacity={0.8} isAnimationActive={false} />
        <Area type="monotone" dataKey="Recovered" stackId="1" stroke="#34d399" fill="#34d399" fillOpacity={0.6} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function NewInfectionsChart({ run, currentDay }: { run: SimulationRun; currentDay: number }) {
  const data = run.days.slice(0, currentDay + 1).map((d) => ({
    day: d.day,
    'New infections': d.totals.newInfections,
  }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#24375c" strokeDasharray="3 3" />
        <XAxis dataKey="day" stroke="#7d92c2" fontSize={11} />
        <YAxis stroke="#7d92c2" fontSize={11} width={52} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `Day ${d}`} />
        <Area type="monotone" dataKey="New infections" stroke="#38e0f8" fill="#38e0f8" fillOpacity={0.35} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

const RUN_COLORS = ['#38e0f8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa']

/** Overlay of total daily new infections across saved scenario runs. */
export function MultiRunChart({ runs }: { runs: SimulationRun[] }) {
  const maxDays = Math.max(...runs.map((r) => r.days.length))
  const data = Array.from({ length: maxDays }, (_, day) => {
    const row: Record<string, number | string | null> = { day }
    runs.forEach((run, i) => {
      const d = run.days[day]
      row[`r${i}`] = d ? d.totals.newInfections : null
    })
    return row
  })
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#24375c" strokeDasharray="3 3" />
        <XAxis dataKey="day" stroke="#7d92c2" fontSize={11} />
        <YAxis stroke="#7d92c2" fontSize={11} width={52} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `Day ${d}`} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {runs.map((run, i) => (
          <Line
            key={run.config ? `${run.disease.id}-${i}` : i}
            type="monotone"
            dataKey={`r${i}`}
            name={runLabel(run, i)}
            stroke={RUN_COLORS[i % RUN_COLORS.length] ?? '#38e0f8'}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

function runLabel(run: SimulationRun, i: number): string {
  const origin = run.config.initialInfectious
  const originId = Object.keys(origin)[0]
  const originName = run.regions.find((r) => r.id === originId)?.name ?? 'multi'
  const interventions = run.config.interventions.length + run.config.events.length
  return `${run.disease.name} @ ${originName}${interventions ? ` (+${interventions} ev/int)` : ''} #${i + 1}`
}

const REGION_COLORS = ['#38e0f8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa', '#f97316', '#22d3ee', '#e879f9']

/** Daily new infections per region (top regions by cumulative cases). */
export function RegionalChart({ run, currentDay }: { run: SimulationRun; currentDay: number }) {
  const topRegions = [...run.regions]
    .map((r) => ({
      id: r.id,
      name: r.name,
      cum: run.days[currentDay]?.regions[r.id]?.cumulativeInfections ?? 0,
    }))
    .sort((a, b) => b.cum - a.cum)
    .slice(0, 6)

  const data = run.days.slice(0, currentDay + 1).map((d) => {
    const row: Record<string, number | string> = { day: d.day }
    for (const r of topRegions) {
      row[r.name] = d.regions[r.id]?.newInfections ?? 0
    }
    return row
  })

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#24375c" strokeDasharray="3 3" />
        <XAxis dataKey="day" stroke="#7d92c2" fontSize={11} />
        <YAxis stroke="#7d92c2" fontSize={11} width={52} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `Day ${d}`} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {topRegions.map((r, i) => (
          <Line
            key={r.id}
            type="monotone"
            dataKey={r.name}
            stroke={REGION_COLORS[i % REGION_COLORS.length] ?? '#38e0f8'}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
