import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { DISEASES } from '../services/data/diseases'
import { SIM_DISEASES } from '../features/simulator/engine/diseases'

/** Map intelligence-catalogue ids to simulator parameter sets where they exist. */
const SIM_MATCH: Record<string, string> = {
  dengue: 'dengue',
  influenza: 'influenza',
  covid19: 'covid19',
  cholera: 'cholera',
  measles: 'measles',
}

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

            {(() => {
              const simId = SIM_MATCH[d.id]
              const sim = simId ? SIM_DISEASES.find((s) => s.id === simId) : undefined
              if (!sim) return null
              return (
                <div className="mt-3 rounded-md border border-ink-700 bg-ink-850 p-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                    Simulation model
                  </p>
                  <p className="mt-1 text-xs text-ink-300">
                    {sim.modelType === 'vector-host'
                      ? 'Vector–host (simplified Ross–Macdonald)'
                      : 'SEIR metapopulation'}{' '}
                    · β={sim.beta} · σ={sim.sigma.toFixed(3)} · γ={sim.gamma.toFixed(3)}
                    {sim.modelType === 'vector-host' && sim.vector
                      ? ` · ${sim.vector.mosquitoesPerHuman} mosquitoes/human`
                      : ''}
                  </p>
                  <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[11px] text-ink-500">
                    {sim.limitations.slice(0, 2).map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              )
            })()}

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
