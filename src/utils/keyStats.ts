import type { Migraine } from '../types/migraine'
import { MEDICATION_WATCH_DAYS } from './medicationOveruse'
import { countMedicationDays, countMigraineDays } from './migraineDays'
import { toISODate } from './date'

export { MEDICATION_WATCH_DAYS }

/** Chiffres clés de l'en-tête, comptés en jours distincts sur 30 jours glissants, aujourd'hui inclus. */
export function keyStats(
  migraines: Migraine[],
  now: Date = new Date(),
): { lastDate: string | null; migraineDays: number; medicationDays: number } {
  const today = toISODate(now)
  const from = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29))
  const window = { start: from, end: today }
  return {
    lastDate: migraines.reduce<string | null>((max, m) => (max === null || m.date > max ? m.date : max), null),
    migraineDays: countMigraineDays(migraines, window),
    medicationDays: countMedicationDays(migraines, window),
  }
}
