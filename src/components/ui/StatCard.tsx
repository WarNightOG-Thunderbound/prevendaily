import type { ReactNode } from 'react'

/** Small labelled metric tile used across dashboards. */
export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: 'default' | 'accent' | 'warn' | 'danger' | 'good'
}) {
  const tones: Record<string, string> = {
    default: 'text-ink-100',
    accent: 'text-accent-400',
    warn: 'text-amber-400',
    danger: 'text-rose-400',
    good: 'text-mint-400',
  }
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900 px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </div>
  )
}
