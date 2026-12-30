import type { Migraine, MedocFavori } from '../types/migraine'
import { countMigraineDays } from './migraineDays'
import { DAYS_PER_MONTH, windowLength, type DateWindow } from './statsOverview'
import { toISODate } from './date'

const WINDOW_DAYS = 91
/** En dessous, une moyenne par mois ne veut rien dire. */
const MIN_DAYS = 28

export interface TreatmentChange {
  nom: string
  start: string
  end: string | null
  /** Jours de migraine par mois sur les 3 mois avant le début. Null si ce temps n'a pas été suivi. */
  before: number | null
  /** Jours de migraine par mois sur les 3 derniers mois de traitement. Null s'il est trop récent. */
  since: number | null
  changePct: number | null
}

function shift(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00')
  return toISODate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days))
}
const later = (a: string, b: string) => (a > b ? a : b)

function perMonth(migraines: Migraine[], window: DateWindow): number | null {
  if (window.end < window.start) return null
  const length = windowLength(window)
  if (length < MIN_DAYS) return null
  return Math.round(((countMigraineDays(migraines, window) * DAYS_PER_MONTH) / length) * 10) / 10
}

/**
 * Traitements de fond, du plus récent au plus ancien, avec les jours de migraine avant et depuis :
 * c'est ainsi qu'un médecin juge un traitement, après 3 mois. `trackedSince` : première crise notée.
 */
export function treatmentChanges(migraines: Migraine[], medocs: MedocFavori[], today: Date = new Date()): TreatmentChange[] {
  if (!migraines.length) return []
  const todayIso = toISODate(today)
  const trackedSince = migraines.reduce((min, m) => (m.date < min ? m.date : min), todayIso)
  return medocs
    .filter((m) => m.isLongTermTreatment)
    .flatMap((m): TreatmentChange[] => {
      const periods = (m.treatmentPeriods ?? [])
        .filter((p) => p.startDate <= todayIso)
        .sort((a, b) => b.startDate.localeCompare(a.startDate))
      const last = periods[0]
      if (!last) return []
      const end = last.endDate && last.endDate < todayIso ? last.endDate : todayIso
      const beforeStart = shift(last.startDate, -WINDOW_DAYS)
      // Déjà sous ce traitement dans les mois d'avant : ce n'est pas un « avant ».
      const alreadyTreated = periods.slice(1).some((p) => (p.endDate ?? todayIso) >= beforeStart)
      const before = alreadyTreated
        ? null
        : perMonth(migraines, { start: later(beforeStart, trackedSince), end: shift(last.startDate, -1) })
      const since = perMonth(migraines, {
        start: later(later(last.startDate, trackedSince), shift(end, 1 - WINDOW_DAYS)),
        end,
      })
      return [{
        nom: m.nom,
        start: last.startDate,
        end: last.endDate,
        before,
        since,
        changePct: before && since !== null ? Math.round(((since - before) / before) * 100) : null,
      }]
    })
    .sort((a, b) => (b.end ?? '9999').localeCompare(a.end ?? '9999') || b.start.localeCompare(a.start))
}
