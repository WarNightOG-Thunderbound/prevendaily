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
import type { SimulationResult } from '../../types/models'

const COMPARISON_COLORS = ['#38e0f8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa']

/** Stacked-area view of SEIR compartments for a single run. */
export function CompartmentChart({ result }: { result: SimulationResult }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={result.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#24375c" strokeDasharray="3 3" />
        <XAxis dataKey="day" stroke="#7d92c2" fontSize={11} tickFormatter={(d: number) => `d${d}`} />
        <YAxis stroke="#7d92c2" fontSize={11} width={48} />
        <Tooltip
          contentStyle={{ background: '#1a2a47', border: '1px solid #33477a', fontSize: 12 }}
          labelFormatter={(d) => `Day ${d}`}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="susceptible" stackId="1" stroke="#4a619c" fill="#4a619c" name="Susceptible" />
        <Area type="monotone" dataKey="exposed" stackId="1" stroke="#fbbf24" fill="#fbbf24" name="Exposed" />
        <Area type="monotone" dataKey="infectious" stackId="1" stroke="#fb7185" fill="#fb7185" name="Infectious" />
        <Area type="monotone" dataKey="recovered" stackId="1" stroke="#34d399" fill="#34d399" name="Recovered/immune" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Overlay of daily new infections across saved scenarios. */
export function ComparisonChart({ results }: { results: SimulationResult[] }) {
  // Align series by day index (all runs share day 0..duration; pad shorter runs).
  const maxDays = Math.max(...results.map((r) => r.series.length))
  const data = Array.from({ length: maxDays }, (_, day) => {
    const row: Record<string, number | string | null> = { day }
    results.forEach((r, i) => {
      const point = r.series[day]
      row[`s${i}`] = point ? point.newInfections : null
    })
    return row
  })

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#24375c" strokeDasharray="3 3" />
        <XAxis dataKey="day" stroke="#7d92c2" fontSize={11} tickFormatter={(d: number) => `d${d}`} />
        <YAxis stroke="#7d92c2" fontSize={11} width={48} />
        <Tooltip
          contentStyle={{ background: '#1a2a47', border: '1px solid #33477a', fontSize: 12 }}
          labelFormatter={(d) => `Day ${d}`}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {results.map((r, i) => (
          <Line
            key={r.config.scenarioName}
            type="monotone"
            dataKey={`s${i}`}
            name={r.config.scenarioName}
            stroke={COMPARISON_COLORS[i % COMPARISON_COLORS.length] ?? '#38e0f8'}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
