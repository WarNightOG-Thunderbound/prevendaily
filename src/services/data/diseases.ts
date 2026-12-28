import type { Disease } from '../../types/models'

/**
 * Disease reference catalogue.
 * Epidemiological parameters (incubation, infectious period, R0) are
 * representative textbook ranges used to pre-fill simulator defaults.
 * Prevention guidance is general public-health information, not medical
 * advice, and references link to WHO/CDC sources.
 */
export const DISEASES: Disease[] = [
  {
    id: 'dengue',
    name: 'Dengue',
    pathogen: 'Dengue virus (DENV-1 to DENV-4)',
    description:
      'Mosquito-borne flavivirus endemic in tropical and subtropical regions. Causes flu-like illness; severe forms include dengue haemorrhagic fever.',
    incubationDays: { min: 4, max: 10 },
    infectiousDays: { min: 4, max: 7 },
    r0Range: { min: 1.5, max: 3.5 },
    transmission: 'Vector-borne (Aedes aegypti / A. albopictus mosquitoes)',
    category: 'Vector-borne',
    prevention: [
      'Eliminate standing water where mosquitoes breed (containers, tyres, blocked drains).',
      'Use EPA-registered insect repellent and wear long sleeves in endemic areas.',
      'Ensure window and door screens are intact; use bed nets where advised.',
      'Seek prompt medical care for high fever with severe headache, pain behind the eyes, or bleeding signs.',
    ],
    references: [
      { label: 'WHO — Dengue', url: 'https://www.who.int/news-room/fact-sheets/detail/dengue-and-severe-dengue' },
      { label: 'CDC — Dengue', url: 'https://www.cdc.gov/dengue/' },
    ],
  },
  {
    id: 'influenza',
    name: 'Influenza-like illness',
    pathogen: 'Influenza A / B viruses',
    description:
      'Acute respiratory infection caused by influenza viruses. Seasonal epidemics are tracked via sentinel surveillance systems.',
    incubationDays: { min: 1, max: 4 },
    infectiousDays: { min: 5, max: 7 },
    r0Range: { min: 1.3, max: 1.8 },
    transmission: 'Respiratory droplets and aerosols; contact with contaminated surfaces',
    category: 'Respiratory',
    prevention: [
      'Get an annual seasonal influenza vaccination, especially if in a risk group.',
      'Wash hands frequently; cover coughs and sneezes.',
      'Stay home when symptomatic to reduce transmission.',
      'Antiviral medication may be recommended by clinicians for high-risk patients early in illness.',
    ],
    references: [
      { label: 'WHO — Influenza', url: 'https://www.who.int/news-room/fact-sheets/detail/influenza-(seasonal)' },
      { label: 'CDC — Influenza', url: 'https://www.cdc.gov/flu/' },
    ],
  },
  {
    id: 'covid19',
    name: 'COVID-19',
    pathogen: 'SARS-CoV-2',
    description:
      'Respiratory disease caused by SARS-CoV-2. Continues to circulate with evolving variants and population immunity.',
    incubationDays: { min: 2, max: 10 },
    infectiousDays: { min: 5, max: 10 },
    r0Range: { min: 2.5, max: 5 },
    transmission: 'Respiratory droplets and aerosols; close contact',
    category: 'Respiratory',
    prevention: [
      'Stay up to date with recommended COVID-19 vaccinations.',
      'Improve indoor ventilation; wear well-fitting masks in high-transmission settings if advised.',
      'Test and isolate when symptomatic; follow local public-health guidance.',
      'High-risk individuals should discuss antiviral eligibility with a clinician promptly after symptom onset.',
    ],
    references: [
      { label: 'WHO — COVID-19', url: 'https://www.who.int/emergencies/diseases/novel-coronavirus-2019' },
      { label: 'CDC — COVID-19', url: 'https://www.cdc.gov/coronavirus/' },
    ],
  },
  {
    id: 'cholera',
    name: 'Cholera',
    pathogen: 'Vibrio cholerae (O1 / O139)',
    description:
      'Acute watery diarrhoeal disease transmitted through contaminated water or food. Rapidly fatal if untreated; easily treated with oral rehydration.',
    incubationDays: { min: 0.5, max: 5 },
    infectiousDays: { min: 7, max: 14 },
    r0Range: { min: 1.5, max: 11 },
    transmission: 'Faecal-oral via contaminated water and food',
    category: 'Enteric',
    prevention: [
      'Drink only treated or boiled water; avoid untreated water and ice of unknown source.',
      'Wash hands with soap before eating and after defecation.',
      'Consume thoroughly cooked food; avoid raw seafood in outbreak areas.',
      'Oral rehydration solution saves lives — begin rehydration immediately for watery diarrhoea.',
    ],
    references: [
      { label: 'WHO — Cholera', url: 'https://www.who.int/news-room/fact-sheets/detail/cholera' },
      { label: 'CDC — Cholera', url: 'https://www.cdc.gov/cholera/' },
    ],
  },
  {
    id: 'measles',
    name: 'Measles',
    pathogen: 'Measles morbillivirus',
    description:
      'Highly contagious viral disease preventable by vaccination. Causes fever, rash, and can lead to severe complications.',
    incubationDays: { min: 7, max: 14 },
    infectiousDays: { min: 8, max: 12 },
    r0Range: { min: 12, max: 18 },
    transmission: 'Airborne droplets and aerosols; extremely contagious',
    category: 'Vaccine-preventable',
    prevention: [
      'Measles vaccination (MMR) is the primary prevention — two doses provide ~97% protection.',
      'During outbreaks, post-exposure vaccination or immunoglobulin may be recommended for contacts.',
      'Isolate suspected cases promptly; airborne precautions apply in healthcare settings.',
      'Verify vaccination status before travel to endemic areas.',
    ],
    references: [
      { label: 'WHO — Measles', url: 'https://www.who.int/news-room/fact-sheets/detail/measles' },
      { label: 'CDC — Measles', url: 'https://www.cdc.gov/measles/' },
    ],
  },
  {
    id: 'west-nile',
    name: 'West Nile virus',
    pathogen: 'West Nile virus (WNV)',
    description:
      'Mosquito-borne flavivirus. Most infections are asymptomatic; a minority develop neuroinvasive disease.',
    incubationDays: { min: 2, max: 14 },
    infectiousDays: { min: 7, max: 10 },
    r0Range: { min: 1.4, max: 3 },
    transmission: 'Vector-borne (Culex mosquitoes); rare transfusion/organ-transmission',
    category: 'Vector-borne',
    prevention: [
      'Use insect repellent and wear protective clothing during mosquito season.',
      'Eliminate standing water breeding sites around homes.',
      'Ensure window screens are intact.',
      'There is no specific antiviral treatment; care is supportive — seek care for severe headache, confusion, or neck stiffness.',
    ],
    references: [
      { label: 'WHO — West Nile virus', url: 'https://www.who.int/news-room/fact-sheets/detail/west-nile-virus' },
      { label: 'CDC — West Nile virus', url: 'https://www.cdc.gov/west-nile-virus/' },
    ],
  },
]

export function getDisease(id: string): Disease | undefined {
  return DISEASES.find((d) => d.id === id)
}
