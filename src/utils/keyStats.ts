import type { Migraine } from '../types/migraine'
import { toISODate } from './date'

/** Jours avec médicament sur 30 jours à partir desquels l'en-tête invite à la vigilance. */
export const MEDICATION_WATCH_DAYS = 8

/** Chiffres clés de l'en-tête, comptés en jours distincts sur 30 jours glissants, aujourd'hui inclus. */
export function keyStats(
  migraines: Migraine[],
  now: Date = new Date(),
): { lastDate: string | null; migraineDays: number; medicationDays: number } {
  const today = toISODate(now)
  const from = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29))
  const recent = migraines.filter((m) => m.date >= from && m.date <= today)
  return {
    lastDate: migraines.reduce<string | null>((max, m) => (max === null || m.date > max ? m.date : max), null),
    migraineDays: new Set(recent.map((m) => m.date)).size,
    medicationDays: new Set(recent.filter((m) => m.medocs.length > 0).map((m) => m.date)).size,
  }
}
