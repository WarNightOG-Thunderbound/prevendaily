import { SIM_DISEASES } from '../engine/diseases'
import { regionsByCountry } from '../engine/regions'
import type { SimDiseaseParams } from '../engine/types'

const inputCls =
  'w-full rounded-md border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-ink-100 focus:border-accent-500 focus:outline-none'
const labelCls = 'mb-1 block text-[11px] font-medium text-ink-400'

/**
 * Scenario setup — essentials first; model parameters under a collapsible
 * "advanced" section. All values feed the deterministic engine.
 */
export function ScenarioSetup({
  disease,
  onDiseaseChange,
  regionIds,
  onToggleRegion,
  originRegionId,
  onOriginChange,
  initialInfectious,
  onInitialInfectiousChange,
  initialExposed,
  onInitialExposedChange,
  durationDays,
  onDurationChange,
}: {
  disease: SimDiseaseParams
  onDiseaseChange: (d: SimDiseaseParams) => void
  regionIds: string[]
  onToggleRegion: (id: string) => void
  originRegionId: string
  onOriginChange: (id: string) => void
  initialInfectious: number
  onInitialInfectiousChange: (n: number) => void
  initialExposed: number
  onInitialExposedChange: (n: number) => void
  durationDays: number
  onDurationChange: (n: number) => void
}) {
  const byCountry = regionsByCountry()
  const allSelected = regionIds.length === [...byCountry.values()].flat().length

  function patchDisease(patch: Partial<SimDiseaseParams>) {
    onDiseaseChange({ ...disease, ...patch })
  }

  return (
    <div className="space-y-4">
      <div>
        <label className={labelCls} htmlFor="sim-disease">Disease</label>
        <select
          id="sim-disease"
          className={inputCls}
          value={SIM_DISEASES.some((d) => d.id === disease.id) ? disease.id : '__custom'}
          onChange={(e) => {
            const d = SIM_DISEASES.find((x) => x.id === e.target.value)
            if (d) onDiseaseChange({ ...d })
          }}
        >
          {SIM_DISEASES.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
          {!SIM_DISEASES.some((d) => d.id === disease.id) && (
            <option value="__custom">{disease.name} (custom)</option>
          )}
        </select>
        <p className="mt-1 text-[11px] text-ink-500">
          {disease.pathogenCategory} · {disease.modelType === 'vector-host' ? 'vector-host model' : 'SEIR model'}
        </p>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className={labelCls}>Regions</label>
          <button
            type="button"
            className="text-[11px] text-accent-400 hover:underline"
            onClick={() =>
              onToggleRegion('__toggle_all__')
            }
          >
            {allSelected ? 'Deselect all' : 'Select all'}
          </button>
        </div>
        <div className="max-h-44 space-y-2 overflow-y-auto rounded-md border border-ink-700 bg-ink-900 p-2">
          {[...byCountry.entries()].map(([country, regs]) => (
            <div key={country}>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">{country}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {regs.map((r) => (
                  <label key={r.id} className="flex items-center gap-1 text-xs text-ink-300">
                    <input
                      type="checkbox"
                      checked={regionIds.includes(r.id)}
                      onChange={() => onToggleRegion(r.id)}
                      className="accent-accent-500"
                    />
                    {r.name}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls} htmlFor="origin">Outbreak origin</label>
          <select id="origin" className={inputCls} value={originRegionId} onChange={(e) => onOriginChange(e.target.value)}>
            {regionIds.map((id) => {
              const r = [...byCountry.values()].flat().find((x) => x.id === id)
              return r ? <option key={id} value={id}>{r.name}</option> : null
            })}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="duration">Duration (days)</label>
          <input
            id="duration" type="number" min={7} max={730} className={inputCls}
            value={durationDays}
            onChange={(e) => onDurationChange(Math.max(7, Math.min(730, Number(e.target.value) || 160)))}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="initI">Initial infectious</label>
          <input
            id="initI" type="number" min={0} className={inputCls}
            value={initialInfectious}
            onChange={(e) => onInitialInfectiousChange(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="initE">Initial exposed</label>
          <input
            id="initE" type="number" min={0} className={inputCls}
            value={initialExposed}
            onChange={(e) => onInitialExposedChange(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>
      </div>

      <details className="rounded-md border border-ink-700 bg-ink-850 p-2.5">
        <summary className="cursor-pointer text-xs font-medium text-ink-300">
          Model parameters & limitations
        </summary>
        <div className="mt-3 space-y-2">
          {disease.modelType === 'seir' && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelCls}>β (beta)</label>
                <input type="number" step="0.05" min="0.01" className={inputCls}
                  value={disease.beta}
                  onChange={(e) => patchDisease({ beta: Number(e.target.value) })} />
              </div>
              <div>
                <label className={labelCls}>σ (sigma)</label>
                <input type="number" step="0.05" min="0.01" max="1" className={inputCls}
                  value={disease.sigma}
                  onChange={(e) => patchDisease({ sigma: Number(e.target.value) })} />
              </div>
              <div>
                <label className={labelCls}>γ (gamma)</label>
                <input type="number" step="0.05" min="0.01" max="1" className={inputCls}
                  value={disease.gamma}
                  onChange={(e) => patchDisease({ gamma: Number(e.target.value) })} />
              </div>
            </div>
          )}
          <ul className="list-disc space-y-1 pl-4 text-[11px] text-ink-400">
            {disease.limitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="text-[11px] text-ink-500">
            Populations are demonstration estimates. Parameters are literature-range approximations,
            not calibrated to any real outbreak.
          </p>
        </div>
      </details>
    </div>
  )
}
