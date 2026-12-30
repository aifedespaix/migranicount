import type { TreatmentPeriod } from '../types/migraine'

const MONTHS = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'juil', 'août', 'sep', 'oct', 'nov', 'déc']

function formatShortDate(iso: string): string {
  const [year, month] = iso.split('-')
  return `${MONTHS[parseInt(month) - 1]} ${year}`
}

/** Période de traitement en bref : « jan 2026 → en cours ». */
export function formatPeriod(period: Pick<TreatmentPeriod, 'startDate' | 'endDate'>): string {
  return `${formatShortDate(period.startDate)} → ${period.endDate ? formatShortDate(period.endDate) : 'en cours'}`
}
