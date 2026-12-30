import type { MedocFavori, Migraine } from '../types/migraine'
import { formatDateFr, formatDuration, toISODate } from './date'
import { countMedicationDays, countMigraineDays, endOf, intakeDate, migraineDates } from './migraineDays'
import { kindOfMed, KIND_LABELS, monthlyLimit } from './medicationOveruse'
import { isRated, symptomFrequency, triggerFrequency, zoneDistribution } from './stats'
import { DAYS_PER_MONTH, formatDecimal, inWindow, windowLength, type DateWindow } from './statsOverview'
import { treatmentChanges, type TreatmentChange } from './treatmentChange'
import { plural } from './text'
import { zoneLabel } from './zone'

export type ReportMonths = 3 | 6 | 12

/** À partir de ce jour, le mois en cours compte parmi les mois demandés ; avant, il s'y ajoute. */
const MIDDLE_OF_MONTH = 15
const TABLE_MONTHS = 3
const CHART_MONTHS = 6
const MAX_MEDS = 6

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
  stopped: { perMonth: number; answered: number } | null
  /** Mois du graphique, du plus ancien au plus récent. */
  chart: ReportMonth[]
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

const round1 = (n: number) => Math.round(n * 10) / 10

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

function spread(values: number[]) {
  if (!values.length) return null
  return { median: median(values), min: Math.min(...values), max: Math.max(...values) }
}

export function reportWindow(months: ReportMonths, today: Date): DateWindow {
  const full = today.getDate() >= MIDDLE_OF_MONTH ? months - 1 : months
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
  months: ReportMonths,
  today: Date = new Date(),
): Report | null {
  if (!crises.length) return null
  const requested = reportWindow(months, today)
  const trackedSince = crises.reduce((min, m) => (m.date < min ? m.date : min), crises[0].date)
  const window = { start: trackedSince > requested.start ? trackedSince : requested.start, end: requested.end }
  if (window.start > window.end) return null
  const shown = inWindow(crises, window)
  const length = windowLength(window)
  // Moins d'un mois de suivi : le nombre constaté, sans le prolonger.
  const monthly = (days: number) => round1((days * DAYS_PER_MONTH) / Math.max(length, DAYS_PER_MONTH))
  const migraineDays = countMigraineDays(crises, window)

  const monthAt = (back: number): ReportMonth => {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1)
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
    const start = toISODate(first)
    const end = toISODate(last)
    return {
      key: start.slice(0, 7),
      start,
      end,
      short: first.toLocaleDateString('fr-FR', { month: 'short' }),
      long: first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
      migraineDays: countMigraineDays(crises, { start, end }),
      partial: end > window.end || trackedSince > start,
      inPeriod: start >= requested.start,
    }
  }
  const periodMonths = Math.round(
    (today.getFullYear() * 12 + today.getMonth()) -
      (Number(requested.start.slice(0, 4)) * 12 + Number(requested.start.slice(5, 7)) - 1),
  ) + 1
  const chart = Array.from({ length: Math.max(CHART_MONTHS, periodMonths) }, (_, i, a = Math.max(CHART_MONTHS, periodMonths)) => monthAt(a - 1 - i))
    .filter((m) => m.end >= trackedSince)
  const tableMonths = chart.slice(-TABLE_MONTHS)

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
    const level = !isRated(m) ? 4 : m.intensite <= 3 ? 1 : m.intensite <= 6 ? 2 : 3
    for (const d of migraineDates(m)) {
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
          outside: iso < trackedSince || iso > window.end,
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
  const stoppedDays = new Set(shown.filter((m) => m.activitesArretees).map((m) => m.date)).size

  const limits: string[] = []
  const noEnd = shown.length - durations.length
  if (noEnd) limits.push(`${plural(noEnd, 'crise')} sans heure de fin, ${noEnd > 1 ? 'comptées' : 'comptée'} pour un seul jour.`)
  const unrated = shown.length - rated.length
  if (unrated) limits.push(`Intensité non notée pour ${plural(unrated, 'crise')}.`)
  if (answered.length && answered.length < shown.length)
    limits.push(`Arrêt des activités renseigné pour ${plural(answered.length, 'crise')} sur ${shown.length}.`)
  if (used.length) limits.push('Seuls les médicaments pris pendant une crise sont comptés.')

  return {
    window,
    trackedSince,
    startsLate: trackedSince > requested.start,
    crises: shown.length,
    migraineDays,
    perMonth: monthly(migraineDays),
    medicationPerMonth: monthly(countMedicationDays(crises, window)),
    intensity: spread(rated.map((m) => m.intensite)),
    duration: spread(durations),
    stopped: answered.length ? { perMonth: monthly(stoppedDays), answered: answered.length } : null,
    chart,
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
      value: formatDecimal(r.stopped.perMonth),
      label: 'jours d’activités arrêtées par mois',
      detail: r.stopped.answered < r.crises ? `noté pour ${plural(r.stopped.answered, 'crise')} sur ${r.crises}` : '',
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
  const since = `${formatDecimal(t.since)} sur les ${t.end ? 'derniers mois du traitement' : 'derniers mois'} (3 au plus)`
  if (t.before === null) return { title, text: `Jours de migraine par mois : ${since}. Pas de suivi suffisant avant le traitement.` }
  const pct = t.changePct === null ? '' : `, soit ${t.changePct > 0 ? '+' : t.changePct < 0 ? '-' : ''}${Math.abs(t.changePct)} %`
  return { title, text: `Jours de migraine par mois : ${formatDecimal(t.before)} avant, ${since}${pct}.` }
}

export function countList(items: { nom: string; count: number }[], total: number): string {
  return items.map((s, i) => `${s.nom.toLowerCase()} ${s.count}${i === 0 ? ` crises sur ${total}` : ''}`).join(', ')
}

export const LIMIT_NOTE =
  'Repère : à partir de ce nombre de jours par mois, pendant plus de 3 mois, on parle de surconsommation (critères ICHD-3, repris par la Société française des céphalées).'

export const shortDate = formatDateFr
