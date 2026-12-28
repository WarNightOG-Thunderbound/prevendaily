import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'

export function AboutPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="About & methodology"
        description="How Prevendaily collects, analyses and presents outbreak information — and what it does not do."
      />

      <div className="space-y-4">
        <Card title="What Prevendaily is">
          <p className="text-sm text-ink-300">
            Prevendaily is a public-health outbreak intelligence and scenario-simulation platform.
            System A ingests public disease reports, normalises them, and flags statistical
            anomalies that may warrant investigation. System B lets users explore how hypothetical
            outbreaks might evolve under different transmission assumptions and interventions.
          </p>
        </Card>

        <Card title="Data provenance and status labels">
          <p className="text-sm text-ink-300">
            Every observation carries a <code className="text-accent-400">dataStatus</code>:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-300">
            <li><strong className="text-ink-100">Confirmed</strong> — verified by the reporting authority.</li>
            <li><strong className="text-ink-100">Provisional</strong> — official but subject to revision.</li>
            <li><strong className="text-ink-100">Suspected signal</strong> — a statistical anomaly only. Never a confirmed outbreak.</li>
            <li><strong className="text-ink-100">Modelled</strong> — hypothetical simulation output, not an observed event.</li>
          </ul>
          <p className="mt-3 text-sm text-ink-300">
            Records marked <strong className="text-amber-400">DEMONSTRATION DATA</strong> are synthetic
            samples used during development. They are not real outbreak reports.
          </p>
        </Card>

        <Card title="Signal detection (current implementation)">
          <p className="text-sm text-ink-300">
            The current detector groups case-count observations by disease and country, builds a
            per-period time series, and flags a group when the latest period exceeds the mean of the
            preceding periods by a threshold ratio (default 2×) with at least 3 baseline periods.
            This is a deliberately simple screening heuristic — it does not adjust for seasonality,
            reporting delays, or population size, and its flags require human verification. A more
            rigorous method (e.g. seasonal-adjusted CUSUM/EWMA) is planned.
          </p>
        </Card>

        <Card title="Simulation model">
          <p className="text-sm text-ink-300">
            The simulator is a deterministic <strong className="text-ink-100">metapopulation</strong>{' '}
            model: each region runs an SEIR compartment model (S→E→I→R) for directly-transmitted
            diseases, or a simplified Ross–Macdonald-style vector–host model for dengue, and
            regions are coupled through a documented daily mobility-mixing term. Interventions
            modify real model parameters: vaccination moves susceptibles to the immune
            compartment, isolation reduces infectious contact, masking/distancing scale contact
            rates, and environmental events scale vector carrying capacity. Healthcare capacity
            affects a strain <em>display metric only</em> — the model does not compute mortality.
            Events (disease introductions, mutations, campaigns, closures) are scheduled by day
            and validated before execution.{' '}
            <strong className="text-ink-100">All outputs are hypothetical model results, not predictions.</strong>
          </p>
          <p className="mt-2 text-sm text-ink-300">
            Known limitations per disease are listed in the simulator's "Model parameters"
            panel. Population figures are demonstration estimates.
          </p>
        </Card>

        <Card title="Technology & hosting">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-300">
            <li>Frontend: React, TypeScript, Vite, Tailwind CSS, Recharts, Leaflet/OpenStreetMap.</li>
            <li>Backend: Firebase Spark plan — Firestore for observations, Firebase Hosting for the app.</li>
            <li>No paid services, no server-side functions, no private credentials in frontend code.</li>
          </ul>
        </Card>

        <Card title="Limitations">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-300">
            <li>Live data ingestion is not yet implemented; current records are demonstration data.</li>
            <li>Signal detection is a simple ratio heuristic, not a validated epidemiological method.</li>
            <li>The simulator is a mean-field model without demographic or network structure.</li>
            <li>Prevention guidance is general information, not medical advice.</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
