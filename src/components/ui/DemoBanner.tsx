export function DemoBanner() {
  return (
    <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-200">
      <strong className="font-semibold">DEMONSTRATION DATA.</strong> The records shown on this
      page are synthetic samples created for development and demonstration. They are not live
      outbreak reports. Live ingestion from public health sources is planned for a later phase.
    </div>
  )
}
