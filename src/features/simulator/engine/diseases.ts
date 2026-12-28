import type { SimDiseaseParams } from './types'

/**
 * Disease parameter sets for the simulator.
 *
 * Parameters are representative literature ranges, NOT calibrated for any
 * specific outbreak. Each entry documents model type and limitations.
 * Custom diseases created via the AI Event Creator get their own params.
 */
export const SIM_DISEASES: SimDiseaseParams[] = [
  {
    id: 'influenza',
    name: 'Seasonal influenza',
    pathogenCategory: 'Influenza A/B virus',
    modelType: 'seir',
    beta: 0.45,
    sigma: 1 / 2, // ~2 day incubation
    gamma: 1 / 5, // ~5 day infectious period
    limitations: [
      'SEIR assumes homogeneous mixing within each region; no age or household structure.',
      'Seasonality, prior immunity and antigenic drift are not modelled.',
      'Beta is an effective contact rate, not a biological constant.',
    ],
  },
  {
    id: 'covid19',
    name: 'COVID-19-like respiratory virus',
    pathogenCategory: 'Coronavirus (fictional-analogue parameters)',
    modelType: 'seir',
    beta: 0.8,
    sigma: 1 / 5,
    gamma: 1 / 7,
    limitations: [
      'SEIR mean-field model; no age stratification, waning immunity or variants.',
      'Vaccination is modelled as immediate full protection at t=0 of the campaign — optimistic.',
      'Healthcare capacity does NOT affect transmission or outcomes in this model.',
    ],
  },
  {
    id: 'measles',
    name: 'Measles',
    pathogenCategory: 'Measles morbillivirus',
    modelType: 'seir',
    beta: 1.4,
    sigma: 1 / 10,
    gamma: 1 / 8,
    limitations: [
      'Very high R0 makes the epidemic sensitive to initial conditions and importations.',
      'No waning immunity or birth cohort effects.',
    ],
  },
  {
    id: 'dengue',
    name: 'Dengue',
    pathogenCategory: 'Dengue virus (DENV)',
    modelType: 'vector-host',
    // Human-to-vector and vector-to-human transmission are handled by the
    // vector-host equations; beta is unused in that mode (kept for schema).
    beta: 0,
    sigma: 1 / 5,
    gamma: 1 / 5,
    vector: {
      mosquitoesPerHuman: 3,
      bitingRate: 0.4, // bites per mosquito per day
      mosquitoMortality: 0.12, // ~8 day average lifespan
      probVectorToHuman: 0.35,
      probHumanToVector: 0.4,
    },
    limitations: [
      'Simplified vector-host model: mosquitoes have no exposed/latent stage (extrinsic incubation ignored).',
      'No serotype structure — secondary infections with antibody-dependent enhancement are not modelled.',
      'Mosquito populations are assumed at carrying capacity and are not climate-driven; environmental events modify capacity only.',
      'Vector mobility between regions is not modelled; only humans mix.',
    ],
  },
  {
    id: 'cholera',
    name: 'Cholera',
    pathogenCategory: 'Vibrio cholerae O1',
    modelType: 'seir',
    beta: 0.9,
    sigma: 1 / 2,
    gamma: 1 / 7,
    limitations: [
      'Waterborne/faecal-oral transmission is approximated as person-to-person contact — environmental contamination reservoirs are NOT explicitly modelled.',
      'Environmental events (flooding, water quality) are represented only as beta/contact modifiers, a coarse proxy.',
      'No asymptomatic carrier state or hyperinfectious individuals.',
    ],
  },
]

export function getSimDisease(id: string): SimDiseaseParams | undefined {
  return SIM_DISEASES.find((d) => d.id === id)
}
