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
        title="Prevention centre"
        description="Evidence-based, general public-health prevention guidance by disease. This is not medical advice — always consult local health authorities and clinicians."
      />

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
