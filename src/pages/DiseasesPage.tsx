import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { DISEASES } from '../services/data/diseases'

export function DiseasesPage() {
  return (
    <div>
      <PageHeader
        title="Disease explorer"
        description="Reference catalogue of diseases tracked by the platform, with epidemiological parameters used to pre-fill simulator defaults."
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DISEASES.map((d) => (
          <Card key={d.id} title={d.name} subtitle={d.pathogen}>
            <p className="text-sm text-ink-300">{d.description}</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded bg-ink-850 p-2">
                <dt className="text-ink-500">Incubation</dt>
                <dd className="font-medium text-ink-100">
                  {d.incubationDays.min}–{d.incubationDays.max} d
                </dd>
              </div>
              <div className="rounded bg-ink-850 p-2">
                <dt className="text-ink-500">Infectious</dt>
                <dd className="font-medium text-ink-100">
                  {d.infectiousDays.min}–{d.infectiousDays.max} d
                </dd>
              </div>
              <div className="rounded bg-ink-850 p-2">
                <dt className="text-ink-500">R₀ range</dt>
                <dd className="font-medium text-ink-100">
                  {d.r0Range.min}–{d.r0Range.max}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-ink-400">
              <span className="font-medium text-ink-300">Transmission:</span> {d.transmission}
            </p>
            <div className="mt-4 flex gap-3 text-xs">
              <Link to="/prevention" className="text-accent-400 hover:underline">
                Prevention guidance →
              </Link>
              <Link to="/simulator" className="text-accent-400 hover:underline">
                Simulate →
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
