import { useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { DISEASES } from '../services/data/diseases'

export function PreventionPage() {
  const [selectedId, setSelectedId] = useState(DISEASES[0]!.id)
  const disease = DISEASES.find((d) => d.id === selectedId) ?? DISEASES[0]!

  return (
    <div>
      <PageHeader
        title="Prevention library"
        description="Evidence-based prevention guidance and how each measure is represented in the simulation model. Educational information — not medical advice; always consult local health authorities."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            name: 'Vaccination',
            body: 'Builds population immunity, reducing the susceptible pool. In the model: moves S→R at a configured daily capacity up to a coverage target during active hours.',
          },
          {
            name: 'Isolation & quarantine',
            body: 'Separates infectious individuals from contacts. In the model: removes a fraction of infectious people from the mixing pool (isolationRate).',
          },
          {
            name: 'Masking & distancing',
            body: 'Reduces effective contact rate. In the model: scales the contact/transmission multiplier during scheduled hours.',
          },
          {
            name: 'School & workplace policies',
            body: 'Closures or schedule changes reduce contacts in specific settings. In the model: targeted policies on schools with day/hour schedules.',
          },
          {
            name: 'Transport & gathering limits',
            body: 'Capacity limits reduce contacts and population mixing. In the model: public-transport target with contact + mobility multipliers.',
          },
          {
            name: 'Vector control',
            body: 'Larviciding, fogging and breeding-site removal reduce mosquito populations. In the model: mosquito-vectors target scaling vector capacity.',
          },
        ].map((m) => (
          <Card key={m.name} title={m.name}>
            <p className="text-xs leading-relaxed text-ink-400">{m.body}</p>
          </Card>
        ))}
      </div>
      <p className="mb-4 text-[11px] text-ink-500">
        Model representations are simplifications — they capture direction and approximate
        magnitude of effects, not certified real-world efficacy. See{' '}
        <a href="/about" className="text-accent-400 hover:underline">Methodology</a> for details.
      </p>

      <div className="grid gap-4 lg:grid-cols-4">
        <Card title="Diseases" className="lg:col-span-1">
          <ul className="space-y-1">
            {DISEASES.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(d.id)}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                    d.id === selectedId
                      ? 'bg-ink-700 font-medium text-ink-100'
                      : 'text-ink-300 hover:bg-ink-800'
                  }`}
                >
                  {d.name}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title={disease.name}
          subtitle={disease.pathogen}
          className="lg:col-span-3"
        >
          <h3 className="text-sm font-semibold text-ink-100">Prevention measures</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-200">
            {disease.prevention.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>

          <h3 className="mt-6 text-sm font-semibold text-ink-100">References</h3>
          <ul className="mt-3 space-y-1.5 text-sm">
            {disease.references.map((r) => (
              <li key={r.url}>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent-400 hover:underline"
                >
                  {r.label} ↗
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
