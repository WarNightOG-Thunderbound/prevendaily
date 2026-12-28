import type { Source } from '../../types/models'

/**
 * Bundled demonstration sources.
 * These point at real publishers, but the records derived from them in
 * `sampleObservations.ts` are SYNTHETIC demonstration data created for
 * development and demos — they are not live ingested reports.
 */
export const DEMO_SOURCES: Source[] = [
  {
    id: 'src-who-don',
    name: 'WHO Disease Outbreak News',
    url: 'https://www.who.int/emergencies/disease-outbreak-news',
    quality: 'primary',
  },
  {
    id: 'src-ecdc',
    name: 'ECDC Communicable Disease Threats Report',
    url: 'https://www.ecdc.europa.eu/en/publications-data/communicable-disease-threats-report',
    quality: 'official',
  },
  {
    id: 'src-healthmap',
    name: 'HealthMap / ProMED-mail',
    url: 'https://healthmap.org/',
    quality: 'aggregator',
  },
]
