import type { Migraine, MedocFavori, TreatmentPeriod } from '../types/migraine'
import type { DateWindow } from './statsOverview'
import { overuseSummary } from './medicationOveruse'
import { countMedicationDays } from './migraineDays'
import { isEndUnknown } from './ongoing'

/** L'intensité a été choisie. Une valeur préremplie n'est pas une mesure. */
export const isRated = (m: Migraine): boolean => !m.intensiteParDefaut

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`
}

function last12Months(from: Date): string[] {
  const months: string[] = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(from.getFullYear(), from.getMonth() - i, 1)
    months.push(monthKey(d))
  }
  return months
}

export function monthlyFrequency(
  migraines: Migraine[],
  from: Date = new Date()
): { month: string; count: number; avgIntensity: number }[] {
  const months = last12Months(from)
  const buckets = new Map(months.map((m) => [m, { count: 0, rated: 0, totalIntensity: 0 }]))
  for (const m of migraines) {
    const bucket = buckets.get(m.date.slice(0, 7))
    if (bucket) {
      bucket.count += 1
      if (isRated(m)) {
        bucket.rated += 1
        bucket.totalIntensity += m.intensite
      }
    }
  }
  return months.map((month) => {
    const b = buckets.get(month)!
    return {
      month,
      count: b.count,
      avgIntensity: b.rated === 0 ? 0 : Math.round((b.totalIntensity / b.rated) * 10) / 10,
    }
  })
}

export function averageIntensityByMonth(
  migraines: Migraine[],
  from: Date = new Date()
): { month: string; avg: number | null }[] {
  const months = last12Months(from)
  const sums = new Map(months.map((m) => [m, { total: 0, count: 0 }]))
  for (const m of migraines) {
    const key = m.date.slice(0, 7)
    const bucket = sums.get(key)
    if (bucket && isRated(m)) {
      bucket.total += m.intensite
      bucket.count += 1
    }
  }
  return months.map((month) => {
    const bucket = sums.get(month)!
    return { month, avg: bucket.count === 0 ? null : Math.round((bucket.total / bucket.count) * 10) / 10 }
  })
}

export function medocEfficacy(
  migraines: Migraine[]
): { nom: string; pctAvortee: number; total: number; avortee: number }[] {
  // Regroupe par medocId (stable) plutôt que par nom : un renommage du médicament au catalogue
  // ne doit pas scinder son historique en deux entités distinctes.
  const byMedoc = new Map<string, { nom: string; total: number; avortee: number }>()
  for (const m of migraines) {
    const keys = new Map<string, string>()
    for (const p of m.medocs) keys.set(p.medocId ?? p.nom, p.nom)
    for (const [key, nom] of keys) {
      const bucket = byMedoc.get(key) ?? { nom, total: 0, avortee: 0 }
      bucket.nom = nom
      bucket.total += 1
      if (m.avortee === true || m.avortee === 'probable') bucket.avortee += 1
      byMedoc.set(key, bucket)
    }
  }
  return Array.from(byMedoc.values()).map(({ nom, total, avortee }) => ({
    nom,
    total,
    avortee,
    pctAvortee: Math.round((avortee / total) * 100),
  }))
}

export function averageDurationMinutes(migraines: Migraine[]): number {
  const durations = migraines
    .filter(hasKnownDuration)
    .map((m) => crisisDurationMin(m.heureDebut, m.heureFin!))
  if (durations.length === 0) return 0
  return Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
}

/** Écarte les crises en cours et celles dont la fin n'est pas renseignée (fin égale au début). */
function hasKnownDuration(m: Migraine): boolean {
  return m.heureFin !== null && !isEndUnknown(m)
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Durée en minutes entre deux heures HH:mm ; une fin avant le début signifie un passage de minuit. */
function crisisDurationMin(debut: string, fin: string): number {
  const diff = toMinutes(fin) - toMinutes(debut)
  return diff < 0 ? diff + 1440 : diff
}

export function frequencyTrendStats(
  migraines: Migraine[],
  from: Date = new Date()
): { total: number; busiestMonth: { month: string; count: number } | null; trendPct: number | null } {
  const months = monthlyFrequency(migraines, from)
  const total = months.reduce((sum, m) => sum + m.count, 0)
  const busiestMonth = months.reduce<{ month: string; count: number } | null>((best, m) => {
    if (m.count === 0) return best
    if (!best || m.count > best.count) return { month: m.month, count: m.count }
    return best
  }, null)
  const last3 = months.slice(-3).reduce((sum, m) => sum + m.count, 0)
  const prev3 = months.slice(-6, -3).reduce((sum, m) => sum + m.count, 0)
  const trendPct = prev3 === 0 ? null : Math.round(((last3 - prev3) / prev3) * 100)
  return { total, busiestMonth, trendPct }
}

export function intensityDistribution(migraines: Migraine[]): { level: number; count: number }[] {
  const counts = new Map<number, number>()
  for (const m of migraines.filter(isRated)) {
    counts.set(m.intensite, (counts.get(m.intensite) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, count]) => ({ level, count }))
}

export function averageIntensity(migraines: Migraine[]): number {
  const rated = migraines.filter(isRated)
  if (rated.length === 0) return 0
  return Math.round((rated.reduce((sum, m) => sum + m.intensite, 0) / rated.length) * 10) / 10
}

export function efficacyRanking(
  migraines: Migraine[]
): { nom: string; pctAvortee: number; total: number; avortee: number }[] {
  // Tri par estimateur lissé (Laplace) : un médoc pris une seule fois avec succès
  // ne doit pas passer devant un médoc efficace sur un historique fourni.
  const smoothed = (d: { avortee: number; total: number }) => (d.avortee + 1) / (d.total + 2)
  return medocEfficacy(migraines)
    .filter((d) => d.total >= 1)
    .sort((a, b) => smoothed(b) - smoothed(a))
}

function dayToISO(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function mondayOf(d: Date): Date {
  const dow = d.getDay()
  const daysToMon = dow === 0 ? 6 : dow - 1
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysToMon)
}

export function dailyFrequency(
  migraines: Migraine[],
  from: Date = new Date(),
  days: number = 30
): { day: string; count: number; maxIntensity: number }[] {
  const result: { day: string; count: number; maxIntensity: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() - i)
    result.push({ day: dayToISO(d), count: 0, maxIntensity: 0 })
  }
  const map = new Map(result.map((r) => [r.day, r]))
  for (const m of migraines) {
    const bucket = map.get(m.date)
    if (bucket) {
      bucket.count++
      if (isRated(m)) bucket.maxIntensity = Math.max(bucket.maxIntensity, m.intensite)
    }
  }
  return result
}

export function weeklyFrequency(
  migraines: Migraine[],
  from: Date = new Date(),
  weeks: number = 12
): { week: string; count: number; avgIntensity: number }[] {
  const thisMonday = mondayOf(from)
  const result: { week: string; count: number; rated: number; totalIntensity: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - i * 7)
    result.push({ week: dayToISO(d), count: 0, rated: 0, totalIntensity: 0 })
  }
  const map = new Map(result.map((r) => [r.week, r]))
  for (const m of migraines) {
    const d = new Date(m.date + 'T00:00:00')
    const key = dayToISO(mondayOf(d))
    const bucket = map.get(key)
    if (bucket) {
      bucket.count++
      if (isRated(m)) {
        bucket.rated++
        bucket.totalIntensity += m.intensite
      }
    }
  }
  return result.map(({ week, count, rated, totalIntensity }) => ({
    week,
    count,
    avgIntensity: rated === 0 ? 0 : Math.round((totalIntensity / rated) * 10) / 10,
  }))
}

export function averageIntensityByDay(
  migraines: Migraine[],
  from: Date = new Date(),
  days: number = 30
): { day: string; avg: number | null }[] {
  const result: { day: string; total: number; count: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() - i)
    result.push({ day: dayToISO(d), total: 0, count: 0 })
  }
  const map = new Map(result.map((r) => [r.day, r]))
  for (const m of migraines) {
    const bucket = map.get(m.date)
    if (bucket && isRated(m)) { bucket.total += m.intensite; bucket.count++ }
  }
  return result.map(({ day, total, count }) => ({ day, avg: count === 0 ? null : Math.round((total / count) * 10) / 10 }))
}

export function averageIntensityByWeek(
  migraines: Migraine[],
  from: Date = new Date(),
  weeks: number = 12
): { week: string; avg: number | null }[] {
  const thisMonday = mondayOf(from)
  const result: { week: string; total: number; count: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - i * 7)
    result.push({ week: dayToISO(d), total: 0, count: 0 })
  }
  const map = new Map(result.map((r) => [r.week, r]))
  for (const m of migraines) {
    const d = new Date(m.date + 'T00:00:00')
    const key = dayToISO(mondayOf(d))
    const bucket = map.get(key)
    if (bucket && isRated(m)) { bucket.total += m.intensite; bucket.count++ }
  }
  return result.map(({ week, total, count }) => ({ week, avg: count === 0 ? null : Math.round((total / count) * 10) / 10 }))
}

export function durationDistribution(migraines: Migraine[]): { label: string; count: number }[] {
  const buckets = [
    { label: '<2h', min: 0, max: 120 },
    { label: '2-4h', min: 120, max: 240 },
    { label: '4-8h', min: 240, max: 480 },
    { label: '>8h', min: 480, max: Infinity },
  ]
  const counts = buckets.map((b) => ({ label: b.label, count: 0 }))
  for (const m of migraines) {
    if (!hasKnownDuration(m)) continue
    const dur = crisisDurationMin(m.heureDebut, m.heureFin!)
    const idx = buckets.findIndex((b) => dur >= b.min && dur < b.max)
    if (idx >= 0) counts[idx].count++
  }
  return counts
}

export function triggerFrequency(migraines: Migraine[]): { tag: string; count: number }[] {
  // Regroupe par id (stable) plutôt que par nom : un renommage du déclencheur
  // ne doit pas scinder son historique en deux entités distinctes.
  const map = new Map<string, { tag: string; count: number }>()
  for (const m of migraines) {
    for (const d of m.declencheurs) {
      const bucket = map.get(d.id) ?? { tag: d.nom, count: 0 }
      bucket.tag = d.nom
      bucket.count += 1
      map.set(d.id, bucket)
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
}

export function symptomFrequency(migraines: Migraine[]): { tag: string; count: number }[] {
  // Regroupe par id (stable) plutôt que par nom : un renommage du symptôme
  // ne doit pas scinder son historique en deux entités distinctes.
  const map = new Map<string, { tag: string; count: number }>()
  for (const m of migraines) {
    for (const s of m.symptomes) {
      const bucket = map.get(s.id) ?? { tag: s.nom, count: 0 }
      bucket.tag = s.nom
      bucket.count += 1
      map.set(s.id, bucket)
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
}

export type Zone = NonNullable<Migraine['zone']>

export function zoneDistribution(migraines: Migraine[]): { zone: Zone; count: number }[] {
  const zones: Zone[] = ['gauche', 'droite', 'bilaterale', 'nuque']
  const counts = new Map<Zone, number>(zones.map((z) => [z, 0]))
  for (const m of migraines) {
    if (m.zone) counts.set(m.zone, (counts.get(m.zone) ?? 0) + 1)
  }
  return zones.map((zone) => ({ zone, count: counts.get(zone)! }))
}

export function startHourDistribution(migraines: Migraine[]): { label: string; count: number }[] {
  const buckets = [
    { label: 'Nuit (0-6h)', min: 0, max: 360 },
    { label: 'Matin (6-12h)', min: 360, max: 720 },
    { label: 'Après-midi (12-18h)', min: 720, max: 1080 },
    { label: 'Soir (18-24h)', min: 1080, max: 1440 },
  ]
  const counts = buckets.map((b) => ({ label: b.label, count: 0 }))
  for (const m of migraines) {
    const t = toMinutes(m.heureDebut)
    const idx = buckets.findIndex((b) => t >= b.min && t < b.max)
    if (idx >= 0) counts[idx].count++
  }
  return counts
}

export function weekdayDistribution(migraines: Migraine[]): { label: string; count: number }[] {
  const labels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
  const counts = labels.map((label) => ({ label, count: 0 }))
  for (const m of migraines) {
    const dow = new Date(m.date + 'T00:00:00').getDay()
    counts[dow === 0 ? 6 : dow - 1].count++
  }
  return counts
}

function monthMedication(migraines: Migraine[], window: DateWindow) {
  const { days: counted, limit } = overuseSummary(migraines, window)
  return { days: countMedicationDays(migraines, window), counted, limit }
}

/** Jours distincts avec au moins une prise de médicament, par mois sur les 12 derniers. `counted` et
 *  `limit` : jours à comparer au repère de surconsommation, et ce repère. */
export function medicationDaysPerMonth(
  migraines: Migraine[],
  from: Date = new Date()
): { month: string; days: number; counted: number; limit: number }[] {
  return last12Months(from).map((month) => ({
    month,
    ...monthMedication(migraines, { start: `${month}-01`, end: `${month}-31` }),
  }))
}

/** Taux d'avortement selon le délai entre le début de crise et la première prise. */
export function abortionRateByDelay(
  migraines: Migraine[]
): { label: string; total: number; avortee: number; pct: number | null }[] {
  const buckets = [
    { label: '<30 min', min: 0, max: 30 },
    { label: '30-60 min', min: 30, max: 60 },
    { label: '1-2h', min: 60, max: 120 },
    { label: '>2h', min: 120, max: Infinity },
  ]
  const counts = buckets.map((b) => ({ label: b.label, total: 0, avortee: 0 }))
  for (const m of migraines) {
    if (!m.medocs.length) continue
    const delay = Math.min(...m.medocs.map((p) => crisisDurationMin(m.heureDebut, p.heure)))
    const idx = buckets.findIndex((b) => delay >= b.min && delay < b.max)
    if (idx < 0) continue
    counts[idx].total++
    if (m.avortee === true || m.avortee === 'probable') counts[idx].avortee++
  }
  return counts.map(({ label, total, avortee }) => ({
    label,
    total,
    avortee,
    pct: total === 0 ? null : Math.round((avortee / total) * 100),
  }))
}

/** Décomptes de soulagement renseigné par médicament (prises sans réponse exclues). */
export function reliefStats(
  migraines: Migraine[]
): { nom: string; oui: number; partiel: number; non: number; total: number }[] {
  const map = new Map<string, { nom: string; oui: number; partiel: number; non: number; total: number }>()
  for (const m of migraines) {
    for (const p of m.medocs) {
      if (!p.soulagement) continue
      const key = p.medocId ?? p.nom
      const bucket = map.get(key) ?? { nom: p.nom, oui: 0, partiel: 0, non: 0, total: 0 }
      bucket.nom = p.nom
      bucket[p.soulagement]++
      bucket.total++
      map.set(key, bucket)
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total)
}

export function intensityStats(migraines: Migraine[]): { avg: number; max: number; severeCount: number } {
  const rated = migraines.filter(isRated)
  if (!rated.length) return { avg: 0, max: 0, severeCount: 0 }
  const avg = averageIntensity(rated)
  const max = Math.max(...rated.map((m) => m.intensite))
  const severeCount = rated.filter((m) => m.intensite >= 7).length
  return { avg, max, severeCount }
}

export function durationStats(migraines: Migraine[]): { avgMin: number; maxMin: number } {
  const durations = migraines
    .filter(hasKnownDuration)
    .map((m) => crisisDurationMin(m.heureDebut, m.heureFin!))
  if (!durations.length) return { avgMin: 0, maxMin: 0 }
  const avg = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
  const max = Math.max(...durations)
  return { avgMin: avg, maxMin: max }
}

export type Period = 'day' | 'week' | 'month'

export function defaultPeriod(migraines: Migraine[]): Period {
  if (migraines.length === 0) return 'month'
  const oldest = migraines.reduce((min, m) => (m.date < min ? m.date : min), migraines[0].date)
  const oldestDate = new Date(oldest + 'T00:00:00')
  const now = new Date()
  const monthsDiff =
    (now.getFullYear() - oldestDate.getFullYear()) * 12 + (now.getMonth() - oldestDate.getMonth())
  if (monthsDiff < 3) return 'day'
  if (monthsDiff < 6) return 'week'
  return 'month'
}

// ─── Analyse des traitements de fond ────────────────────────────────────────

export function buildActivePeriodTimeline(
  medocs: MedocFavori[],
): { medoc: string; start: string; end: string }[] {
  const today = new Date().toISOString().slice(0, 10)
  const entries: { medoc: string; start: string; end: string }[] = []
  for (const m of medocs) {
    if (!m.isLongTermTreatment || !m.treatmentPeriods?.length) continue
    for (const p of m.treatmentPeriods) {
      entries.push({ medoc: m.nom, start: p.startDate, end: p.endDate ?? today })
    }
  }
  return entries.sort((a, b) => a.start.localeCompare(b.start))
}

export function buildPerTreatmentTimelines(
  medocs: MedocFavori[],
): { name: string; periods: { start: string; end: string }[] }[] {
  const today = new Date().toISOString().slice(0, 10)
  return medocs
    .filter((m) => m.isLongTermTreatment && m.treatmentPeriods?.length)
    .map((m) => ({
      name: m.nom,
      periods: m.treatmentPeriods!.map((p) => ({
        start: p.startDate,
        end: p.endDate ?? today,
      })),
    }))
}

export function isDateInTreatmentPeriod(
  date: string,
  timeline: { start: string; end: string }[],
): boolean {
  return timeline.some((t) => date >= t.start && date <= t.end)
}

export function splitMigrainesByPeriod(
  migraines: Migraine[],
  timeline: { start: string; end: string }[],
): { inPeriod: Migraine[]; outPeriod: Migraine[] } {
  const inPeriod: Migraine[] = []
  const outPeriod: Migraine[] = []
  for (const m of migraines) {
    if (isDateInTreatmentPeriod(m.date, timeline)) inPeriod.push(m)
    else outPeriod.push(m)
  }
  return { inPeriod, outPeriod }
}

/** Fusionne des intervalles [start, end] triés et se chevauchant, pour ne pas compter deux fois les jours communs. */
function mergeDateIntervals(
  intervals: { start: string; end: string }[],
): { start: string; end: string }[] {
  if (!intervals.length) return []
  const sorted = [...intervals].sort((a, b) => a.start.localeCompare(b.start))
  const merged: { start: string; end: string }[] = [{ ...sorted[0] }]
  for (const cur of sorted.slice(1)) {
    const last = merged[merged.length - 1]
    if (cur.start <= last.end) {
      if (cur.end > last.end) last.end = cur.end
    } else {
      merged.push({ ...cur })
    }
  }
  return merged
}

export interface PeriodStats {
  avgFreqPerMonth: number
  avgDurationMin: number
  avgIntensity: number
  count: number
}

export interface TreatmentEfficacyResult {
  medoc: string
  periods: TreatmentPeriod[]
  inPeriod: PeriodStats
  outPeriod: PeriodStats
  reductionPct: { freq: number | null; duration: number | null; intensity: number | null }
}

export function treatmentEfficacyAnalysis(
  migraines: Migraine[],
  medocs: MedocFavori[],
): TreatmentEfficacyResult[] {
  if (!migraines.length) return []
  const today = new Date().toISOString().slice(0, 10)
  const sortedDates = [...migraines].map((m) => m.date).sort()
  const firstDate = sortedDates[0]
  const totalDays =
    (new Date(today).getTime() - new Date(firstDate).getTime()) / 86400000 || 1
  const totalMonths = totalDays / 30.44

  const pctChange = (inV: number, outV: number): number | null =>
    outV === 0 ? null : Math.round(((inV - outV) / outV) * 100)

  return medocs
    .filter((m) => m.isLongTermTreatment && m.treatmentPeriods?.length)
    .map((med) => {
      const medTimeline = med.treatmentPeriods!.map((p) => ({
        start: p.startDate < firstDate ? firstDate : p.startDate,
        end: (p.endDate ?? today) > today ? today : (p.endDate ?? today),
      }))

      const { inPeriod, outPeriod } = splitMigrainesByPeriod(migraines, medTimeline)

      const treatDays = mergeDateIntervals(medTimeline).reduce((sum, t) => {
        const d = (new Date(t.end).getTime() - new Date(t.start).getTime()) / 86400000
        return sum + Math.max(0, d)
      }, 0)

      const treatMonths = Math.max(treatDays / 30.44, 0.001)
      const outMonths = Math.max(totalMonths - treatMonths, 0.001)

      const freqIn = inPeriod.length / treatMonths
      const freqOut = outPeriod.length / outMonths
      const avgDurIn = averageDurationMinutes(inPeriod)
      const avgDurOut = averageDurationMinutes(outPeriod)
      const avgIntIn = averageIntensity(inPeriod)
      const avgIntOut = averageIntensity(outPeriod)

      return {
        medoc: med.nom,
        periods: med.treatmentPeriods!,
        inPeriod: {
          avgFreqPerMonth: Math.round(freqIn * 10) / 10,
          avgDurationMin: avgDurIn,
          avgIntensity: avgIntIn,
          count: inPeriod.length,
        },
        outPeriod: {
          avgFreqPerMonth: Math.round(freqOut * 10) / 10,
          avgDurationMin: avgDurOut,
          avgIntensity: avgIntOut,
          count: outPeriod.length,
        },
        reductionPct: {
          freq: pctChange(freqIn, freqOut),
          duration: pctChange(avgDurIn, avgDurOut),
          intensity: pctChange(avgIntIn, avgIntOut),
        },
      }
    })
}
