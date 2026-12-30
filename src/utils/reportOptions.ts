import { getJSON, setJSON } from '../storage/storage'
import { defaultFrom } from './statsOverview'

export type ReportSection =
  | 'essentiel' | 'medicaments' | 'traitement' | 'calendrier' | 'symptomes' | 'declencheurs' | 'notes'

export interface ReportOptions {
  /** Nombre de mois, depuis la première crise, ou depuis la date `from`. */
  months: 3 | 6 | 12 | 'tout' | 'date'
  from: string
  questions: string
  showName: boolean
  name: string
  sections: Record<ReportSection, boolean>
}

const KEY = 'bilan'

/** Ce qui peut toucher à la vie privée est décoché : à ajouter volontairement. */
const DEFAULTS: ReportOptions = {
  months: 3,
  from: '',
  questions: '',
  showName: false,
  name: '',
  sections: {
    essentiel: true, medicaments: true, traitement: true, calendrier: true, symptomes: true,
    declencheurs: false, notes: false,
  },
}

/** Réglages du bilan, gardés sur cet appareil seulement. */
export function loadReportOptions(): ReportOptions {
  const saved = getJSON<Partial<ReportOptions>>(KEY, {})
  const from = saved.from || defaultFrom(new Date())
  return { ...DEFAULTS, ...saved, from, sections: { ...DEFAULTS.sections, ...saved.sections } }
}

export function saveReportOptions(o: ReportOptions): void {
  setJSON(KEY, o)
}
