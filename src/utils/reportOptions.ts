import { getJSON, setJSON } from '../storage/storage'
import type { ReportMonths } from './report'

export type ReportSection =
  | 'essentiel' | 'medicaments' | 'traitement' | 'calendrier' | 'symptomes' | 'declencheurs' | 'notes'

export interface ReportOptions {
  months: ReportMonths
  questions: string
  showName: boolean
  name: string
  sections: Record<ReportSection, boolean>
}

const KEY = 'bilan'

/** Ce qui peut toucher à la vie privée est décoché : à ajouter volontairement. */
const DEFAULTS: ReportOptions = {
  months: 3,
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
  return { ...DEFAULTS, ...saved, sections: { ...DEFAULTS.sections, ...saved.sections } }
}

export function saveReportOptions(o: ReportOptions): void {
  setJSON(KEY, o)
}
