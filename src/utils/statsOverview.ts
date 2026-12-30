import type { Migraine } from '../types/migraine'
import { formatDateFr, toISODate } from './date'
import { findDuplicates, mergeCopies } from './duplicates'
import { countMigraineDays, migraineDates } from './migraineDays'
import { intensityOn } from './evolution'

/** Période choisie en haut de la page de stats : elle s'applique à toute la page. */
export type StatsRange = '30j' | '3m' | '12m' | { from: string }

export const DAYS_PER_MONTH = 30
const DAYS_IN_3_MONTHS = 91

export interface DateWindow {
  start: string
  end: string
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)
}

/** Nombre de jours de la fenêtre, bornes comprises. */
export function windowLength({ start, end }: DateWindow): number {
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
  if (typeof range === 'object') {
    const start = new Date(range.from + 'T00:00:00')
    const current = { start: range.from, end: toISODate(today) }
    return {
      current,
      previous: { start: toISODate(addDays(start, -windowLength(current))), end: toISODate(addDays(start, -1)) },
    }
  }
  const days = range === '30j' ? DAYS_PER_MONTH : DAYS_IN_3_MONTHS
  return {
    current: { start: toISODate(addDays(today, 1 - days)), end: toISODate(today) },
    previous: { start: toISODate(addDays(today, 1 - 2 * days)), end: toISODate(addDays(today, -days)) },
  }
}

/** Date de la première crise notée, ou `fallback` s'il n'y en a pas : le début du suivi. */
export function firstDate(migraines: Migraine[], fallback: string): string {
  return migraines.reduce((min, m) => (m.date < min ? m.date : min), fallback)
}

/** Date proposée la première fois : le début du mois, six mois plus tôt. */
export function defaultFrom(today: Date): string {
  return toISODate(new Date(today.getFullYear(), today.getMonth() - 6, 1))
}

/** Jours par mois de 30 jours. Moins d'un mois : le nombre constaté, sans prolonger la tendance. */
export function daysPerMonth(days: number, window: DateWindow): number {
  return Math.round(((days * DAYS_PER_MONTH) / Math.max(windowLength(window), DAYS_PER_MONTH)) * 10) / 10
}

/** Mois, trimestres ou années du calendrier que touche la fenêtre ; les bouts s'arrêtent à ses bornes. */
export function calendarBuckets({ start, end }: DateWindow, months: 1 | 3 | 12): (DateWindow & { first: Date })[] {
  const from = new Date(start + 'T00:00:00')
  const out: (DateWindow & { first: Date })[] = []
  let first = new Date(from.getFullYear(), Math.floor(from.getMonth() / months) * months, 1)
  while (toISODate(first) <= end) {
    const next = new Date(first.getFullYear(), first.getMonth() + months, 1)
    const a = toISODate(first)
    const b = toISODate(addDays(next, -1))
    out.push({ first, start: a > start ? a : start, end: b < end ? b : end })
    first = next
  }
  return out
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
  const first = firstDate(migraines, current.end)
  const days = countMigraineDays(migraines, current)
  // Sur la partie réellement suivie de la fenêtre.
  const perMonth = daysPerMonth(days, { start: first > current.start ? first : current.start, end: current.end })

  let change: number | null = null
  if (first <= previous.start) {
    const before = (countMigraineDays(migraines, previous) * DAYS_PER_MONTH) / windowLength(previous)
    change = Math.round((perMonth - before) * 10) / 10
  }
  return { days, crises: inWindow(migraines, current).length, perMonth, change }
}

/** Les 3 premiers et les 3 derniers mois de la période, en jours par mois. Null si elle fait moins de 6 mois. */
export function periodEvolution(migraines: Migraine[], window: DateWindow): { first: number; last: number } | null {
  const tracked = firstDate(migraines, window.end)
  const start = tracked > window.start ? tracked : window.start
  if (windowLength({ start, end: window.end }) < 2 * DAYS_IN_3_MONTHS) return null
  const shift = (iso: string, n: number) => toISODate(addDays(new Date(iso + 'T00:00:00'), n))
  const average = (w: DateWindow) => daysPerMonth(countMigraineDays(migraines, w), w)
  return {
    first: average({ start, end: shift(start, DAYS_IN_3_MONTHS - 1) }),
    last: average({ start: shift(window.end, 1 - DAYS_IN_3_MONTHS), end: window.end }),
  }
}

export interface MigraineBar {
  key: string
  /** Libellé complet, lu au toucher. */
  title: string
  /** Repère sous l'axe, vide quand il n'y a pas la place. */
  tick: string
  /** Intensité maximale (par jour), jours de migraine (par semaine ou mois), ou leur moyenne par mois au-delà. */
  value: number
  crises: number
  /** Jour avec crise dont l'intensité n'a pas été notée. */
  unrated?: boolean
}

/** Hauteur d'une barre sans intensité notée : visible, sans passer pour une mesure. */
const UNRATED_BAR = 1

const longDay = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDay = (iso: string) => formatDateFr(iso).slice(0, 5)

export type BarScale = 'jour' | 'semaine' | 'mois' | 'trimestre' | 'annee'

/** Période dessinée : jamais de barres vides avant la première crise d'une période choisie à la main. */
function drawnWindow(migraines: Migraine[], range: StatsRange, today: Date): DateWindow {
  const { current } = rangeWindows(range, today)
  if (typeof range === 'string') return current
  const first = firstDate(migraines, current.end)
  return first > current.start ? { start: first, end: current.end } : current
}

/** Ce que représente une barre : assez large pour que le graphique tienne sur un téléphone. */
export function barScale(migraines: Migraine[], range: StatsRange, today: Date = new Date()): BarScale {
  if (range === '30j') return 'jour'
  if (range === '3m') return 'semaine'
  if (range === '12m') return 'mois'
  const window = drawnWindow(migraines, range, today)
  const days = windowLength(window)
  if (days <= 45) return 'jour'
  if (days <= 126) return 'semaine'
  if (calendarBuckets(window, 1).length <= 24) return 'mois'
  return calendarBuckets(window, 3).length <= 32 ? 'trimestre' : 'annee'
}

/** « octobre 2026 », « janvier à mars 2026 », « 2026 » */
export function bucketTitle(first: Date, months: 1 | 3 | 12): string {
  const year = first.getFullYear()
  if (months === 12) return String(year)
  const name = (d: Date) => d.toLocaleDateString('fr-FR', { month: 'long' })
  if (months === 1) return `${name(first)} ${year}`
  return `${name(first)} à ${name(new Date(year, first.getMonth() + 2, 1))} ${year}`
}

export function migraineBars(
  migraines: Migraine[],
  range: StatsRange,
  today: Date = new Date(),
): MigraineBar[] {
  const window = drawnWindow(migraines, range, today)
  const scale = barScale(migraines, range, today)
  const length = windowLength(window)
  const bars: MigraineBar[] = []
  if (scale === 'jour') {
    for (let i = length - 1; i >= 0; i--) {
      const iso = toISODate(addDays(today, -i))
      const items = migraines.filter((m) => migraineDates(m).includes(iso))
      bars.push({
        key: iso,
        title: longDay(iso),
        tick: i === 0 ? "auj." : i % 7 === 0 ? shortDay(iso) : '',
        value: Math.max(0, ...items.map((m) => intensityOn(m, iso) ?? UNRATED_BAR)),
        unrated: items.length > 0 && items.every((m) => intensityOn(m, iso) === null),
        crises: items.length,
      })
    }
    return bars
  }
  if (scale === 'semaine') {
    // Blocs de 7 jours finissant aujourd'hui : seule la première semaine peut être incomplète.
    for (let w = Math.ceil(length / 7) - 1; w >= 0; w--) {
      const first = toISODate(addDays(today, -w * 7 - 6))
      const start = first > window.start ? first : window.start
      const end = toISODate(addDays(today, -w * 7))
      bars.push({
        key: start,
        title: `du ${shortDay(start)} au ${shortDay(end)}`,
        tick: w % 3 === 0 ? shortDay(start) : '',
        value: countMigraineDays(migraines, { start, end }),
        crises: inWindow(migraines, { start, end }).length,
      })
    }
    return bars
  }
  const months = scale === 'mois' ? 1 : scale === 'trimestre' ? 3 : 12
  const buckets = calendarBuckets(window, months)
  const step = Math.ceil(buckets.length / 8)
  return buckets.map(({ first, start, end }, i) => {
    const days = countMigraineDays(migraines, { start, end })
    const month = first.getMonth()
    let tick = ''
    if (scale === 'annee') tick = i % step === 0 ? String(first.getFullYear()) : ''
    else if (month === 0 && (scale === 'trimestre' || buckets.length > 12)) tick = String(first.getFullYear())
    else if (scale === 'mois' && buckets.length <= 12) tick = first.toLocaleDateString('fr-FR', { month: 'narrow' })
    else if (scale === 'mois' && month === 6) tick = 'juil.'
    return {
      key: toISODate(first),
      title: bucketTitle(first, months) + (start > toISODate(first) ? ` (dès le ${shortDay(start)})` : ''),
      tick,
      value: months === 1 ? days : daysPerMonth(days, { start, end }),
      crises: inWindow(migraines, { start, end }).length,
    }
  })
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
