import type { Migraine, MedocPris } from '../types/migraine'
import type { DateWindow } from './statsOverview'
import { addDaysISO } from './date'
import { dayOf, lastNoted } from './evolution'
import { crisisMinutes, durationMinutes } from './ongoing'

/** Durée à partir de laquelle une date compte comme jour de migraine : celle qu'utilisent les études. */
const MIN_MINUTES_PER_DAY = 30
const MINUTE = 60_000

type Timed = Pick<Migraine, 'date' | 'heureDebut' | 'heureFin' | 'dateFin'>

const startOf = (m: Timed): Date => new Date(`${m.date}T${m.heureDebut}:00`)

const nextDate = (iso: string): string => addDaysISO(iso, 1)

/** Fin réelle de la crise, ou null si elle est en cours ou inconnue. */
export function endOf(m: Timed): Date | null {
  const minutes = crisisMinutes(m)
  return minutes === null ? null : new Date(startOf(m).getTime() + minutes * MINUTE)
}

/** Prise avant le début noté : au-delà de ce délai, sans fin connue, c'est plutôt une prise du lendemain. */
const EARLY_INTAKE_MINUTES = 120

/** Date réelle d'une prise. Une heure antérieure au début est celle du lendemain si la crise durait
 *  encore ; sinon le médicament a été pris un peu avant le début noté. */
export function intakeDate(m: Timed, p: Pick<MedocPris, 'heure' | 'jour'>): string {
  if (p.jour !== undefined) return addDaysISO(m.date, p.jour)
  if (p.heure >= m.heureDebut) return m.date
  const next = nextDate(m.date)
  const end = endOf(m)
  const after = end
    ? new Date(`${next}T${p.heure}:00`) <= end
    : durationMinutes(p.heure, m.heureDebut) > EARLY_INTAKE_MINUTES
  return after ? next : m.date
}

/** Dates où un médicament a été pris pendant la crise. */
export function medicationDates(m: Migraine): string[] {
  return [...new Set(m.medocs.map((p) => intakeDate(m, p)))].sort()
}

/**
 * Dates du calendrier que couvre la crise : celle du début, puis chaque date où elle dure au moins
 * 30 minutes. Sans fin connue, elle compte jusqu'au dernier moment noté, ou pour sa seule date de début.
 */
export function migraineDates(m: Migraine): string[] {
  const dates = [m.date]
  const end = endOf(m)
  if (!end) {
    const last = dayOf(lastNoted(m) ?? 0)
    for (let day = 1; day <= last; day++) dates.push(addDaysISO(m.date, day))
    return dates
  }
  for (let iso = nextDate(m.date); ; iso = nextDate(iso)) {
    const minutes = (end.getTime() - new Date(iso + 'T00:00:00').getTime()) / MINUTE
    if (minutes < MIN_MINUTES_PER_DAY) return dates
    dates.push(iso)
  }
}

function countDates(dates: string[], window?: DateWindow): number {
  return new Set(window ? dates.filter((d) => d >= window.start && d <= window.end) : dates).size
}

/** Jours distincts avec une crise. Donner toutes les crises : l'une d'elles peut avoir commencé la veille de la fenêtre. */
export function countMigraineDays(migraines: Migraine[], window?: DateWindow): number {
  return countDates(migraines.flatMap(migraineDates), window)
}

/** Jours distincts avec au moins une prise de médicament. */
export function countMedicationDays(migraines: Migraine[], window?: DateWindow): number {
  return countDates(migraines.flatMap(medicationDates), window)
}
