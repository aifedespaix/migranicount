import type { CatalogTag, Evolution, Migraine } from '../types/migraine'
import { addDaysISO, toISODate } from './date'
import { crisisMinutes, durationMinutes, startedOverADayAgo } from './ongoing'

export const MOMENTS_PER_DAY = 4
export const MOMENT_LABELS = ['Nuit', 'Matin', 'Après-midi', 'Soir'] as const
const MOMENT_SHORT = ['Nuit', 'Matin', 'Aprèm', 'Soir'] as const

type Crisis = Pick<Migraine, 'date' | 'heureDebut' | 'heureFin' | 'dateFin' | 'intensite' | 'intensiteParDefaut' | 'evolution'>
type Tracked = Crisis & Pick<Migraine, 'symptomes'>
type Dated = Pick<Migraine, 'date' | 'heureDebut' | 'heureFin' | 'dateFin'>

const quarter = (hhmm: string): number => Math.floor(Number(hhmm.slice(0, 2)) / 6)
const dayDiff = (from: string, to: string): number =>
  Math.round((new Date(to + 'T00:00:00').getTime() - new Date(from + 'T00:00:00').getTime()) / 86_400_000)

export const firstMoment = (m: Pick<Migraine, 'heureDebut'>): number => quarter(m.heureDebut)

export function momentAt(m: Pick<Migraine, 'date'>, at: Date): number {
  return dayDiff(m.date, toISODate(at)) * MOMENTS_PER_DAY + Math.floor(at.getHours() / 6)
}

/** Moments que couvre la crise, du début à la fin, ou à maintenant si elle est en cours. */
export function momentsOf(m: Dated, now: Date = new Date()): number[] {
  const first = firstMoment(m)
  let last = first
  if (m.heureFin === null) last = momentAt(m, now)
  else {
    const minutes = crisisMinutes(m)
    // Une minute de moins : une fin à 18 h pile n'entame pas la soirée.
    if (minutes) last = momentAt(m, new Date(new Date(`${m.date}T${m.heureDebut}:00`).getTime() + (minutes - 1) * 60_000))
  }
  return Array.from({ length: Math.max(1, last - first + 1) }, (_, i) => first + i)
}

export const dayOf = (moment: number): number => Math.floor(moment / MOMENTS_PER_DAY)
export const shortMoment = (moment: number): string => MOMENT_SHORT[moment % MOMENTS_PER_DAY]

/** « Mardi 15 » */
export function dayLabel(date: string, day: number, weekday: 'long' | 'short' = 'long'): string {
  const label = new Date(addDaysISO(date, day) + 'T00:00:00').toLocaleDateString('fr-FR', { weekday, day: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** « mardi après-midi » */
export function momentLabel(date: string, moment: number): string {
  const weekday = new Date(addDaysISO(date, dayOf(moment)) + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long' })
  return moment % MOMENTS_PER_DAY === 0
    ? `nuit de ${weekday}`
    : `${weekday} ${MOMENT_LABELS[moment % MOMENTS_PER_DAY].toLowerCase()}`
}

export function groupByDay(moments: number[]): { day: number; moments: number[] }[] {
  const out: { day: number; moments: number[] }[] = []
  for (const k of moments) {
    if (out[out.length - 1]?.day !== dayOf(k)) out.push({ day: dayOf(k), moments: [] })
    out[out.length - 1].moments.push(k)
  }
  return out
}

/** Le formulaire suit la crise moment par moment au lieu de demander une seule intensité. */
export const hasEvolution = (m: Pick<Migraine, 'evolution' | 'dateFin' | 'date' | 'heureFin'>): boolean =>
  !!m.evolution || (m.heureFin !== null && !!m.dateFin && m.dateFin > m.date)

/** Copie du suivi. Sans suivi, l'intensité déjà notée devient celle du premier moment. */
export function evolutionOf(m: Crisis): Evolution {
  if (m.evolution) return JSON.parse(JSON.stringify(m.evolution))
  return { intensites: m.intensiteParDefaut ? {} : { [firstMoment(m)]: m.intensite }, symptomes: {} }
}

/** Rien de plus que ce que dirait une crise ordinaire : ouvert par erreur, le suivi peut être oublié. */
export function isTrivial(m: Pick<Migraine, 'evolution' | 'heureDebut'>): boolean {
  if (!m.evolution) return true
  const first = firstMoment(m)
  return (
    Object.keys(m.evolution.intensites).every((k) => Number(k) === first) &&
    Object.values(m.evolution.symptomes).every((l) => !l.length) &&
    (m.evolution.suivis ?? []).every((k) => k === first)
  )
}

/** Moments où un symptôme est limité, ou null s'il a duré toute la crise. */
export function limitedTo(evolution: Evolution | undefined, id: string): number[] | null {
  const list = evolution?.symptomes[id]
  return list?.length ? list : null
}

/** Intensité globale : la plus forte notée pendant la crise. */
export function overallIntensity(m: Crisis, now: Date = new Date()): Pick<Migraine, 'intensite' | 'intensiteParDefaut'> {
  if (!m.evolution) return { intensite: m.intensite, intensiteParDefaut: m.intensiteParDefaut }
  const inside = momentsOf(m, now).flatMap((k) => m.evolution!.intensites[k] ?? [])
  // Notes hors de la crise après une correction d'horaire : mieux vaut elles que rien.
  const values = inside.length ? inside : Object.values(m.evolution.intensites)
  return values.length
    ? { intensite: Math.max(...values), intensiteParDefaut: undefined }
    : { intensite: 5, intensiteParDefaut: true }
}

/** Dernier moment où la personne a noté quelque chose, ou null sans suivi. */
export function lastNoted(m: Pick<Migraine, 'evolution'>): number | null {
  if (!m.evolution) return null
  const all = [...Object.keys(m.evolution.intensites).map(Number), ...(m.evolution.suivis ?? []), ...Object.values(m.evolution.symptomes).flat()]
  return all.length ? Math.max(...all) : null
}

/** Intensité d'une date : la plus forte de ce jour-là. Null si rien n'y est noté. */
export function intensityOn(m: Crisis, iso: string): number | null {
  const byMoment = Object.entries(m.evolution?.intensites ?? {})
  if (!byMoment.length) return m.intensiteParDefaut ? null : m.intensite
  const day = dayDiff(m.date, iso)
  const values = byMoment.filter(([k]) => dayOf(Number(k)) === day).map(([, v]) => v)
  return values.length ? Math.max(...values) : null
}

/** Crise en cours suivie récemment : elle dure vraiment, ce n'est pas une fin oubliée. */
export function isFollowed(m: Crisis, now: Date = new Date()): boolean {
  const last = lastNoted(m)
  return last !== null && startedOverADayAgo(m, now) && momentAt(m, now) - last <= MOMENTS_PER_DAY
}

const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)

function noted(e: Evolution): number[] {
  return [...new Set([...Object.keys(e.intensites).map(Number), ...(e.suivis ?? [])])].sort((a, b) => a - b)
}

/** Ce que propose la note d'un moment : ce qui était vrai juste avant. */
export function suggestionAt(m: Tracked, moment: number): { intensite: number | null; symptomes: string[] } {
  const e = evolutionOf(m)
  const before = noted(e).filter((k) => k <= moment)
  const reference = before.length ? before[before.length - 1] : firstMoment(m)
  const rated = Object.keys(e.intensites).map(Number).filter((k) => k <= moment).sort((a, b) => a - b).pop()
  return {
    intensite: rated === undefined ? null : e.intensites[rated],
    symptomes: m.symptomes.filter((s) => limitedTo(e, s.id)?.includes(reference) ?? true).map((s) => s.id),
  }
}

/** Note un moment pendant la crise : ce qui continue s'étend, ce qui s'est arrêté s'arrête là. */
export function noteMoment(
  m: Tracked,
  moment: number,
  input: { intensite: number | null; symptomes: CatalogTag[] },
  now: Date = new Date(),
): Pick<Migraine, 'evolution' | 'symptomes' | 'intensite' | 'intensiteParDefaut'> {
  const evolution = evolutionOf(m)
  const others = noted(evolution).filter((k) => k !== moment)
  const first = firstMoment(m)
  const previous = others.filter((k) => k < moment).pop() ?? first
  const next = others.find((k) => k > moment)
  const checked = new Set(input.symptomes.map((s) => s.id))
  const known = new Set(m.symptomes.map((s) => s.id))
  const symptomes = [...m.symptomes, ...input.symptomes.filter((s) => !known.has(s.id))].filter(({ id }) => {
    const limits = limitedTo(evolution, id)
    delete evolution.symptomes[id]
    if (checked.has(id)) {
      if (known.has(id) && !limits) return true
      if (!known.has(id) && moment === first && next === undefined) return true
      const still = limits?.includes(previous) ? range(previous, moment) : [moment]
      evolution.symptomes[id] = [...new Set([...(limits ?? []), ...still])].sort((a, b) => a - b)
      return true
    }
    const left = (limits ?? range(first, Math.max(moment, momentAt(m, now)))).filter((k) => k < moment || (next !== undefined && k >= next))
    if (left.length) evolution.symptomes[id] = left
    return left.length > 0
  })
  if (input.intensite === null) delete evolution.intensites[moment]
  else evolution.intensites[moment] = input.intensite
  evolution.suivis = [...new Set([...(evolution.suivis ?? []), moment])].sort((a, b) => a - b)
  return { evolution, symptomes, ...overallIntensity({ ...m, evolution }, now) }
}

/** Minutes entre le début et une prise ; négatif si elle a eu lieu avant. */
export function intakeMinutes(m: Pick<Migraine, 'heureDebut'>, p: { heure: string; jour?: number }): number {
  if (p.jour === undefined) return durationMinutes(m.heureDebut, p.heure)
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return p.jour * 1440 + minutes(p.heure) - minutes(m.heureDebut)
}
