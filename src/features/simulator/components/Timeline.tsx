import type { PreventionPolicy, SimulationEvent } from '../engine/types'
import { SPEEDS, type PlaybackSpeed } from '../playback'

export type { PlaybackSpeed }

/**
 * Simulation timeline: scrubber + transport controls + speed.
 * `day` indexes the precomputed daily snapshots — simulated time,
 * not real time.
 */
export function Timeline({
  day,
  duration,
  playing,
  speed,
  events,
  policies,
  onDayChange,
  onTogglePlay,
  onReset,
  onSpeedChange,
}: {
  day: number
  duration: number
  playing: boolean
  speed: PlaybackSpeed
  events: SimulationEvent[]
  policies?: PreventionPolicy[]
  onDayChange: (day: number) => void
  onTogglePlay: () => void
  onReset: () => void
  onSpeedChange: (s: PlaybackSpeed) => void
}) {
  // Event ticks on the scrubber.
  const eventTicks = events
    .filter((e) => e.startDay <= duration)
    .map((e) => ({ day: e.startDay, name: e.name }))
  const policyTicks = (policies ?? [])
    .filter((p) => p.enabled && p.startDay <= duration)
    .map((p) => ({ day: p.startDay, name: p.name }))

  const btn =
    'rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-xs font-medium text-ink-200 hover:bg-ink-700 disabled:opacity-40'

  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button type="button" className={btn} onClick={onReset} title="Reset to day 0" aria-label="Reset simulation">
            ⏮
          </button>
          <button
            type="button"
            className={`${btn} min-w-[4.5rem]`}
            onClick={() => onDayChange(Math.max(0, day - 1))}
            disabled={day <= 0}
            aria-label="Previous day"
          >
            ◀ Day
          </button>
          <button
            type="button"
            className="rounded-md bg-accent-600 px-4 py-1.5 text-sm font-semibold text-ink-950 hover:bg-accent-500"
            onClick={onTogglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? '⏸ Pause' : '▶ Play'}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => onDayChange(Math.min(duration, day + 1))}
            disabled={day >= duration}
            aria-label="Next day"
          >
            Day ▶
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => onDayChange(duration)}
            disabled={day >= duration}
            aria-label="Skip to end"
          >
            ⏭
          </button>
        </div>

        <div className="flex items-center gap-2 text-sm">
          <span className="font-mono text-base font-semibold tabular-nums text-accent-400">
            Day {day}
          </span>
          <span className="text-ink-500">/ {duration}</span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs text-ink-400">Speed</span>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeedChange(s)}
              className={`rounded px-2 py-1 text-xs font-medium ${
                speed === s ? 'bg-ink-600 text-ink-100' : 'text-ink-400 hover:text-ink-200'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      {/* Scrubber with event ticks */}
      <div className="relative mt-3">
        <input
          type="range"
          min={0}
          max={duration}
          value={day}
          onChange={(e) => onDayChange(Number(e.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-700 accent-accent-500"
          aria-label="Simulation day scrubber"
        />
        {eventTicks.map((t) => (
          <div
            key={`ev-${t.day}-${t.name}`}
            className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-amber-400"
            style={{ left: `${(t.day / duration) * 100}%` }}
            title={`Day ${t.day}: ${t.name}`}
          />
        ))}
        {policyTicks.map((t) => (
          <div
            key={`pol-${t.day}-${t.name}`}
            className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-sky-400"
            style={{ left: `${(t.day / duration) * 100}%` }}
            title={`Day ${t.day}: policy "${t.name}"`}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-ink-500">
        <span>
          Day 0 — scenario start
          {eventTicks.length + policyTicks.length > 0 && (
            <span className="ml-2">
              <span className="mr-1 inline-block h-2 w-0.5 bg-amber-400 align-middle" /> events
              <span className="mx-1 ml-2 inline-block h-2 w-0.5 bg-sky-400 align-middle" /> policies
            </span>
          )}
        </span>
        <span>Day {duration} — end</span>
      </div>
    </div>
  )
}
