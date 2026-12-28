export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-ink-600 px-4 py-8 text-center text-sm text-ink-400">
      {message}
    </div>
  )
}
