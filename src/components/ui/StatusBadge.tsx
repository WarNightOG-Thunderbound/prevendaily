import type { DataStatus } from '../../types/models'

const STYLES: Record<DataStatus, { label: string; cls: string }> = {
  confirmed: {
    label: 'Confirmed',
    cls: 'border-mint-500/40 bg-mint-500/10 text-mint-400',
  },
  provisional: {
    label: 'Provisional',
    cls: 'border-accent-500/40 bg-accent-500/10 text-accent-400',
  },
  'suspected-signal': {
    label: 'Suspected signal',
    cls: 'border-amber-400/40 bg-amber-400/10 text-amber-400',
  },
  modelled: {
    label: 'Model output',
    cls: 'border-ink-500 bg-ink-700/40 text-ink-300',
  },
}

/** Badge that always communicates the verification level of a record. */
export function StatusBadge({ status }: { status: DataStatus }) {
  const s = STYLES[status]
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium leading-4 ${s.cls}`}
      title={
        status === 'suspected-signal'
          ? 'Statistical anomaly — not a confirmed outbreak'
          : status === 'modelled'
            ? 'Hypothetical model output — not an observed event'
            : undefined
      }
    >
      {s.label}
    </span>
  )
}
