import type { MedocFavori, Migraine } from '../types/migraine'
import { formatDateFr, formatDuration, toISODate } from './date'
import { countMedicationDays, countMigraineDays, endOf, intakeDate, migraineDates } from './migraineDays'
import { intensityOn } from './evolution'
import { kindOfMed, KIND_LABELS, monthlyLimit } from './medicationOveruse'
import { isRated, symptomFrequency, triggerFrequency, zoneDistribution } from './stats'
import {
  bucketTitle, calendarBuckets, daysPerMonth, firstDate, formatDecimal, inWindow, type DateWindow,
} from './statsOverview'
import { treatmentChanges, type TreatmentChange } from './treatmentChange'
import { plural } from './text'
import { zoneLabel } from './zone'

/** Un nombre de mois, ou une date de début. */
export type ReportPeriod = 3 | 6 | 12 | { from: string }

/** À partir de ce jour, le mois en cours compte parmi les mois demandés ; avant, il s'y ajoute. */
const MIDDLE_OF_MONTH = 15
const TABLE_MONTHS = 3
const CHART_MONTHS = 6
/** Au-delà, une barre par trimestre, puis par an : le graphique reste lisible sur un téléphone. */
const MAX_MONTH_BARS = 13
const MAX_QUARTER_BARS = 13
const MAX_MEDS = 5

export interface ReportBar {
  key: string
  /** Sous la barre : « oct. », « T3 », « 2026 ». */
  short: string
  long: string
  /** Jours de migraine du mois, ou moyenne par mois du trimestre ou de l'année. */
  value: number
  partial: boolean
  inPeriod: boolean
}

export interface ReportMonth extends DateWindow {
  key: string
  /** « oct. » */
  short: string
  /** « octobre 2026 » */
  long: string
  migraineDays: number
  /** Le mois n'est pas terminé, ou le suivi a commencé en cours de mois. */
  partial: boolean
  inPeriod: boolean
}

export interface ReportMed {
  nom: string
  kind: string
  limit: number | null
  /** Jours de prise, pour chacun des mois du tableau. */
  days: number[]
  relief: { oui: number; partiel: number; non: number; unknown: number }
}

export interface ReportDay {
  day: number
  /** 0 : pas de crise. 1 à 3 : légère, modérée, forte. 4 : intensité non notée. */
  level: 0 | 1 | 2 | 3 | 4
  meds: string[]
  outside: boolean
}

export interface Report {
  window: DateWindow
  trackedSince: string
  startsLate: boolean
  crises: number
  migraineDays: number
  perMonth: number
  medicationPerMonth: number
  intensity: { median: number; min: number; max: number } | null
  duration: { median: number; min: number; max: number } | null
  /** Crises qui ont arrêté les activités, parmi celles où la question a une réponse. */
  stopped: { crises: number; answered: number } | null
  /** Barres du graphique, de la plus ancienne à la plus récente. */
  chart: ReportBar[]
  /** Ce que valent les barres, ou ce que signifie l'astérisque. */
  chartNote: string
  tableMonths: ReportMonth[]
  meds: ReportMed[]
  otherMeds: number
  treatments: TreatmentChange[]
  calendar: { month: ReportMonth; offset: number; days: ReportDay[] }[]
  /** Lettre de chaque médicament sur le calendrier. */
  letters: { letter: string; nom: string }[]
  symptoms: { nom: string; count: number }[]
  zones: { nom: string; count: number }[]
  triggers: { nom: string; count: number }[]
  notes: { date: string; text: string }[]
  limits: string[]
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

function spread(values: number[]) {
  if (!values.length) return null
  return { median: median(values), min: Math.min(...values), max: Math.max(...values) }
}

export function reportWindow(period: ReportPeriod, today: Date): DateWindow {
  if (typeof period === 'object') return { start: period.from, end: toISODate(today) }
  const full = today.getDate() >= MIDDLE_OF_MONTH ? period - 1 : period
  return {
    start: toISODate(new Date(today.getFullYear(), today.getMonth() - full, 1)),
    end: toISODate(today),
  }
}

/** Lettres distinctes : l'initiale si elle est libre, sinon une autre lettre du nom, sinon un chiffre. */
function assignLetters(noms: string[]): Map<string, string> {
  const used = new Set<string>()
  const out = new Map<string, string>()
  noms.forEach((nom, i) => {
    const letters = nom.normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase()
    const letter = [...letters].find((l) => !used.has(l)) ?? String((i + 1) % 10)
    used.add(letter)
    out.set(nom, letter)
  })
  return out
}

export function buildReport(
  crises: Migraine[],
  medocs: MedocFavori[],
  period: ReportPeriod,
  today: Date = new Date(),
): Report | null {
  if (!crises.length) return null
  const requested = reportWindow(period, today)
  const trackedSince = firstDate(crises, crises[0].date)
  const window = { start: trackedSince > requested.start ? trackedSince : requested.start, end: requested.end }
  if (window.start > window.end) return null
  const shown = inWindow(crises, window)
  const migraineDays = countMigraineDays(crises, window)

  const monthAt = (back: number): ReportMonth => {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1)
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
    const start = toISODate(first)
    const end = toISODate(last)
    // Une période qui commence en cours de mois ne compte ce mois qu'à partir de là, partout dans le bilan.
    const cut = requested.start > start && requested.start <= end
    return {
      key: start.slice(0, 7),
      start,
      end,
      short: first.toLocaleDateString('fr-FR', { month: 'short' }),
      long: first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
      migraineDays: countMigraineDays(crises, { start: cut ? requested.start : start, end }),
      partial: end > window.end || trackedSince > start || cut,
      inPeriod: end >= requested.start,
    }
  }
  const periodMonths = Math.round(
    (today.getFullYear() * 12 + today.getMonth()) -
      (Number(requested.start.slice(0, 4)) * 12 + Number(requested.start.slice(5, 7)) - 1),
  ) + 1
  const shownMonths = Math.max(CHART_MONTHS, Math.min(periodMonths, MAX_MONTH_BARS))
  const recent = Array.from({ length: shownMonths }, (_, i) => monthAt(shownMonths - 1 - i))
    .filter((m) => m.end >= trackedSince)
  const tableMonths = recent.filter((m) => m.inPeriod).slice(-TABLE_MONTHS)

  let chart: ReportBar[] = recent.map((m) => ({ ...m, value: m.migraineDays }))
  let chartNote = recent.some((m) => m.partial) ? '* mois incomplet' : ''
  if (calendarBuckets(window, 1).length > MAX_MONTH_BARS) {
    const months = calendarBuckets(window, 3).length <= MAX_QUARTER_BARS ? 3 : 12
    chartNote = months === 3 ? 'Moyenne de chaque trimestre (T1 : janvier à mars)' : 'Moyenne de chaque année'
    chart = calendarBuckets(window, months).map(({ first, start, end }) => ({
      key: toISODate(first),
      short: months === 12 || first.getMonth() === 0 ? String(first.getFullYear()) : `T${first.getMonth() / 3 + 1}`,
      long: bucketTitle(first, months),
      value: daysPerMonth(countMigraineDays(crises, { start, end }), { start, end }),
      partial: false,
      inPeriod: true,
    }))
  }

  // Médicaments pris pendant la période, du plus au moins utilisé.
  const byMed = new Map<string, { nom: string; dates: Set<string>; relief: ReportMed['relief'] }>()
  for (const m of crises) {
    for (const p of m.medocs) {
      const date = intakeDate(m, p)
      if (date < window.start || date > window.end) continue
      const key = p.medocId ?? p.nom
      const med = byMed.get(key) ?? { nom: p.nom, dates: new Set<string>(), relief: { oui: 0, partiel: 0, non: 0, unknown: 0 } }
      med.nom = p.nom
      med.dates.add(date)
      med.relief[p.soulagement ?? 'unknown'] += 1
      byMed.set(key, med)
    }
  }
  const used = [...byMed.values()].sort((a, b) => b.dates.size - a.dates.size || a.nom.localeCompare(b.nom, 'fr'))
  const kept = used.slice(0, MAX_MEDS)
  const letters = assignLetters(kept.map((m) => m.nom))
  const meds = kept.map((m): ReportMed => {
    const kind = kindOfMed(m.nom)
    return {
      nom: m.nom,
      kind: KIND_LABELS[kind],
      limit: monthlyLimit(kind),
      days: tableMonths.map((t) => [...m.dates].filter((d) => d >= t.start && d <= t.end).length),
      relief: m.relief,
    }
  })

  const levels = new Map<string, ReportDay['level']>()
  for (const m of crises) {
    for (const d of migraineDates(m)) {
      const n = intensityOn(m, d)
      const level = n === null ? 4 : n <= 3 ? 1 : n <= 6 ? 2 : 3
      const known = levels.get(d)
      if (known === undefined || known === 4 || (level !== 4 && level > known)) levels.set(d, level)
    }
  }
  const calendar = tableMonths.map((month) => {
    const first = new Date(month.start + 'T00:00:00')
    const count = Number(month.end.slice(8))
    return {
      month,
      offset: (first.getDay() + 6) % 7,
      days: Array.from({ length: count }, (_, i): ReportDay => {
        const iso = `${month.key}-${String(i + 1).padStart(2, '0')}`
        return {
          day: i + 1,
          level: levels.get(iso) ?? 0,
          meds: kept.filter((m) => m.dates.has(iso)).map((m) => letters.get(m.nom)!),
          outside: iso < window.start || iso > window.end,
        }
      }),
    }
  })

  const rated = shown.filter(isRated)
  const durations = shown.flatMap((m) => {
    const end = endOf(m)
    return end ? [(end.getTime() - new Date(`${m.date}T${m.heureDebut}:00`).getTime()) / 60_000] : []
  })
  const answered = shown.filter((m) => typeof m.activitesArretees === 'boolean')

  const limits: string[] = []
  if (window.start > trackedSince && !window.start.endsWith('-01'))
    limits.push(`Le premier mois est compté à partir du ${longDate(window.start)}.`)
  const noEnd = shown.length - durations.length
  if (noEnd) limits.push(`${plural(noEnd, 'crise')} sans heure de fin, ${noEnd > 1 ? 'comptées' : 'comptée'} pour un seul jour.`)
  const unrated = shown.length - rated.length
  if (unrated) limits.push(`Intensité non notée pour ${plural(unrated, 'crise')}.`)
  if (used.length) limits.push('Seuls les médicaments pris pendant une crise sont comptés.')

  return {
    window,
    trackedSince,
    startsLate: trackedSince > requested.start,
    crises: shown.length,
    migraineDays,
    perMonth: daysPerMonth(migraineDays, window),
    medicationPerMonth: daysPerMonth(countMedicationDays(crises, window), window),
    intensity: spread(rated.map((m) => m.intensite)),
    duration: spread(durations),
    stopped: answered.length ? { crises: answered.filter((m) => m.activitesArretees).length, answered: answered.length } : null,
    chart,
    chartNote,
    tableMonths,
    meds,
    otherMeds: used.length - kept.length,
    treatments: treatmentChanges(crises, medocs, today).filter((t) => (t.end ?? window.end) >= window.start),
    calendar,
    letters: kept
      .filter((m) => [...m.dates].some((d) => d >= tableMonths[0].start))
      .map((m) => ({ letter: letters.get(m.nom)!, nom: m.nom })),
    symptoms: symptomFrequency(shown).slice(0, 6).map((s) => ({ nom: s.tag, count: s.count })),
    zones: zoneDistribution(shown).filter((z) => z.count).sort((a, b) => b.count - a.count)
      .map((z) => ({ nom: zoneLabel(z.zone) ?? z.zone, count: z.count })),
    triggers: triggerFrequency(shown).slice(0, 5).map((t) => ({ nom: t.tag, count: t.count })),
    notes: shown.filter((m) => m.notes?.trim()).sort((a, b) => b.date.localeCompare(a.date))
      .map((m) => ({ date: m.date, text: m.notes!.trim() })),
    limits,
  }
}

// ─── Textes communs à l'écran et au PDF ─────────────────────────────────────

const longDate = (iso: string) =>
  new Date(iso + 'T00:00:00')
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .replace(/^1 /, '1er ')

export function periodText(r: Report): string {
  return `Du ${longDate(r.window.start)} au ${longDate(r.window.end)}`
}

export function countsText(r: Report): string {
  return `${plural(r.crises, 'crise')}, ${plural(r.migraineDays, 'jour')} de migraine`
}

export interface Figure { value: string; label: string; detail: string }

export function figures(r: Report): Figure[] {
  const out: Figure[] = [
    {
      value: formatDecimal(r.perMonth),
      label: 'jours de migraine par mois',
      detail: r.tableMonths.map((m) => `${m.short} ${m.migraineDays}`).join(', '),
    },
    { value: formatDecimal(r.medicationPerMonth), label: 'jours avec médicament par mois', detail: '' },
  ]
  if (r.intensity) {
    const { median: mid, min, max } = r.intensity
    out.push({ value: `${formatDecimal(mid)}/10`, label: 'intensité habituelle', detail: min === max ? '' : `de ${min} à ${max}` })
  }
  if (r.duration) {
    const { median: mid, min, max } = r.duration
    out.push({
      value: formatDuration(Math.round(mid)),
      label: 'durée habituelle',
      detail: min === max ? '' : `de ${formatDuration(min)} à ${formatDuration(max)}`,
    })
  }
  if (r.stopped)
    out.push({
      value: `${r.stopped.crises} sur ${r.stopped.answered}`,
      label: r.stopped.crises > 1 ? 'crises ont arrêté les activités' : 'crise a arrêté les activités',
      detail: r.stopped.answered < r.crises ? `${r.crises - r.stopped.answered} sans réponse` : '',
    })
  return out
}

export function reliefText({ oui, partiel, non, unknown }: ReportMed['relief']): string {
  const parts = [oui && `oui ${oui}`, partiel && `en partie ${partiel}`, non && `non ${non}`, unknown && `non noté ${unknown}`]
  return parts.filter(Boolean).join(', ')
}

export function treatmentText(t: TreatmentChange): { title: string; text: string } {
  const title = t.end
    ? `${t.nom}, du ${longDate(t.start)} au ${longDate(t.end)}`
    : `${t.nom}, depuis le ${longDate(t.start)}`
  if (t.since === null) return { title, text: 'Trop récent pour comparer avant et depuis.' }
  const since = `${formatDecimal(t.since)} ${t.end ? 'à la fin du traitement' : 'ces derniers mois'}`
  if (t.before === null) return { title, text: `Jours de migraine par mois : ${since}. Pas de suivi suffisant avant le traitement pour comparer.` }
  const pct = t.changePct === null ? '' : `, soit ${t.changePct > 0 ? '+' : t.changePct < 0 ? '-' : ''}${Math.abs(t.changePct)} %`
  return { title, text: `Jours de migraine par mois : ${formatDecimal(t.before)} avant, ${since}${pct}. Calculé sur 3 mois au plus de chaque côté.` }
}

export function countList(items: { nom: string; count: number }[], total: number): string {
  return items.map((s, i) => `${s.nom.toLowerCase()} ${s.count}${i === 0 ? ` crises sur ${total}` : ''}`).join(', ')
}

/** Nombre au-dessus d'une barre ; sans décimale quand les barres sont serrées. */
export function barValue(b: ReportBar, chart: ReportBar[]): string {
  return `${formatDecimal(chart.length > 8 ? Math.round(b.value) : b.value)}${b.partial ? '*' : ''}`
}

export const LIMIT_NOTE =
  'Repère : à partir de ce nombre de jours par mois, pendant plus de 3 mois, on parle de surconsommation (critères ICHD-3, repris par la Société française des céphalées).'

export const shortDate = formatDateFr
