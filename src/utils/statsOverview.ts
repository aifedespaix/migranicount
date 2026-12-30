import type { Migraine } from '../types/migraine'
import { formatDateFr, toISODate } from './date'
import { findDuplicates, mergeCopies } from './duplicates'

/** Période choisie en haut de la page de stats : elle s'applique à toute la page. */
export type StatsRange = '30j' | '3m' | '12m'

/** Repères de prises par mois : au-delà, le risque de céphalée par abus médicamenteux augmente. */
export const MEDICATION_WATCH_DAYS = 8
export const MEDICATION_HIGH_DAYS = 10

const DAYS_PER_MONTH = 30
const DAYS_IN_3_MONTHS = 91

export interface DateWindow {
  start: string
  end: string
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)
}

/** Nombre de jours de la fenêtre, bornes comprises. */
function windowLength({ start, end }: DateWindow): number {
  const ms = new Date(end + 'T00:00:00').getTime() - new Date(start + 'T00:00:00').getTime()
  return Math.round(ms / 86400000) + 1
}

/** Fenêtre affichée et fenêtre précédente de même durée, pour comparer. */
export function rangeWindows(
  range: StatsRange,
  today: Date = new Date(),
): { current: DateWindow; previous: DateWindow } {
  if (range === '12m') {
    const start = new Date(today.getFullYear(), today.getMonth() - 11, 1)
    return {
      current: { start: toISODate(start), end: toISODate(today) },
      previous: {
        start: toISODate(new Date(start.getFullYear() - 1, start.getMonth(), 1)),
        end: toISODate(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())),
      },
    }
  }
  const days = range === '30j' ? DAYS_PER_MONTH : DAYS_IN_3_MONTHS
  return {
    current: { start: toISODate(addDays(today, 1 - days)), end: toISODate(today) },
    previous: { start: toISODate(addDays(today, 1 - 2 * days)), end: toISODate(addDays(today, -days)) },
  }
}

export function inWindow(migraines: Migraine[], { start, end }: DateWindow): Migraine[] {
  return migraines.filter((m) => m.date >= start && m.date <= end)
}

/**
 * Une entrée par crise : les copies d'une même crise ne doivent pas gonfler les statistiques.
 * `groups` vient du store, qui écarte les crises que l'utilisateur a déclarées différentes.
 */
export function withoutCopies(migraines: Migraine[], groups: Migraine[][] = findDuplicates(migraines)): Migraine[] {
  if (!groups.length) return migraines
  const replaced = new Set(groups.flat())
  // Des copies qui se contredisent ne se fusionnent pas : la plus récente fait foi.
  const kept = groups.map(
    (copies) => mergeCopies(copies) ?? copies.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a)),
  )
  return [...migraines.filter((m) => !replaced.has(m)), ...kept]
}

/** Jours distincts avec au moins une crise. */
export function countMigraineDays(migraines: Migraine[]): number {
  return new Set(migraines.map((m) => m.date)).size
}

/** Jours distincts avec au moins une prise de médicament. */
export function countMedicationDays(migraines: Migraine[]): number {
  return countMigraineDays(migraines.filter((m) => m.medocs.length > 0))
}

export interface MigraineDaysSummary {
  days: number
  crises: number
  /** Jours de migraine par mois (30 jours), sur la partie réellement suivie de la fenêtre. */
  perMonth: number
  /** Écart de jours par mois avec la fenêtre précédente ; null si elle n'est pas entièrement suivie. */
  change: number | null
}

export function migraineDaysSummary(
  migraines: Migraine[],
  range: StatsRange,
  today: Date = new Date(),
): MigraineDaysSummary {
  const { current, previous } = rangeWindows(range, today)
  const first = migraines.reduce((min, m) => (m.date < min ? m.date : min), current.end)
  const round = (n: number) => Math.round(n * 10) / 10

  const inCurrent = inWindow(migraines, current)
  const days = countMigraineDays(inCurrent)
  const tracked = windowLength({ start: first > current.start ? first : current.start, end: current.end })
  // Moins d'un mois de suivi : on ne prolonge pas la tendance, on garde le nombre de jours constaté.
  const perMonth = (days * DAYS_PER_MONTH) / Math.max(tracked, DAYS_PER_MONTH)

  let change: number | null = null
  if (first <= previous.start) {
    const before = countMigraineDays(inWindow(migraines, previous))
    change = round(perMonth - (before * DAYS_PER_MONTH) / windowLength(previous))
  }
  return { days, crises: inCurrent.length, perMonth: round(perMonth), change }
}

export interface MigraineBar {
  key: string
  /** Libellé complet, lu au toucher. */
  title: string
  /** Repère sous l'axe, vide quand il n'y a pas la place. */
  tick: string
  /** Intensité maximale du jour (30 jours), ou nombre de jours de migraine (3 et 12 mois). */
  value: number
  crises: number
}

const longDay = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDay = (iso: string) => formatDateFr(iso).slice(0, 5)

export function migraineBars(
  migraines: Migraine[],
  range: StatsRange,
  today: Date = new Date(),
): MigraineBar[] {
  const bars: MigraineBar[] = []
  if (range === '30j') {
    for (let i = DAYS_PER_MONTH - 1; i >= 0; i--) {
      const iso = toISODate(addDays(today, -i))
      const items = inWindow(migraines, { start: iso, end: iso })
      bars.push({
        key: iso,
        title: longDay(iso),
        tick: i === 0 ? "auj." : i % 7 === 0 ? shortDay(iso) : '',
        value: Math.max(0, ...items.map((m) => m.intensite)),
        crises: items.length,
      })
    }
  } else if (range === '3m') {
    // Blocs de 7 jours finissant aujourd'hui : aucune semaine incomplète ne fausse la lecture.
    for (let w = 12; w >= 0; w--) {
      const start = toISODate(addDays(today, -w * 7 - 6))
      const end = toISODate(addDays(today, -w * 7))
      const items = inWindow(migraines, { start, end })
      bars.push({
        key: start,
        title: `du ${shortDay(start)} au ${shortDay(end)}`,
        tick: w % 3 === 0 ? shortDay(start) : '',
        value: countMigraineDays(items),
        crises: items.length,
      })
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const first = new Date(today.getFullYear(), today.getMonth() - i, 1)
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
      const items = inWindow(migraines, { start: toISODate(first), end: toISODate(last) })
      bars.push({
        key: toISODate(first),
        title: first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
        tick: first.toLocaleDateString('fr-FR', { month: 'narrow' }),
        value: countMigraineDays(items),
        crises: items.length,
      })
    }
  }
  return bars
}

export const MOMENTS = ['Nuit', 'Matin', 'Après-midi', 'Soir'] as const
export const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const

/** Crises par moment de la journée (tranches de 6 h) et par jour de la semaine : grid[moment][jour]. */
export function momentGrid(migraines: Migraine[]): number[][] {
  const grid = MOMENTS.map(() => WEEKDAYS.map(() => 0))
  for (const m of migraines) {
    const moment = Math.floor(Number(m.heureDebut.slice(0, 2)) / 6)
    const day = (new Date(m.date + 'T00:00:00').getDay() + 6) % 7
    if (grid[moment]) grid[moment][day]++
  }
  return grid
}

const MIN_CRISES_FOR_PATTERN = 8

/** Phrase qui résume la grille, seulement quand un moment ou un jour ressort vraiment. */
export function momentInsight(grid: number[][]): string {
  const total = grid.flat().reduce((a, b) => a + b, 0)
  if (total < MIN_CRISES_FOR_PATTERN) return 'Encore trop peu de crises pour voir une habitude.'
  const byMoment = grid.map((row) => row.reduce((a, b) => a + b, 0))
  const byDay = WEEKDAYS.map((_, d) => grid.reduce((sum, row) => sum + row[d], 0))
  const topMoment = Math.max(...byMoment)
  const topDay = Math.max(...byDay)
  // Au moins 1,6 fois la part attendue si les crises tombaient au hasard.
  const moment = topMoment / total >= 0.4 ? ['la nuit', 'le matin', "l'après-midi", 'le soir'][byMoment.indexOf(topMoment)] : ''
  const day = topDay / total >= 0.23 ? `le ${WEEKDAYS[byDay.indexOf(topDay)]}` : ''
  if (moment && day) return `Elles commencent surtout ${moment}, et plus souvent ${day}.`
  if (moment || day) return `Elles commencent surtout ${moment || day}.`
  return 'Aucun moment ne ressort nettement.'
}

/** "5.3" → "5,3" */
export function formatDecimal(n: number): string {
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}
