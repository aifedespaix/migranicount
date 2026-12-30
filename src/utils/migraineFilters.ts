import type { Migraine } from '../types/migraine'
import { ZONE_LABELS, zoneLabel } from './zone'
import { intensityLabel } from './intensity'
import { stepMissingCount } from './stepValidation'
import { formatDateFr, toISODate } from './date'

export type Periode = '' | '30j' | '3mois' | 'annee' | 'dates'
export type ChoiceKey = 'intensites' | 'medocs' | 'symptomes' | 'declencheurs' | 'zones' | 'etats'

/** Filtres de la liste. Dans une rubrique, un seul choix suffit ; entre rubriques, tous comptent. */
export interface ListFilters extends Record<ChoiceKey, string[]> {
  keyword: string
  periode: Periode
  dateFrom: string
  dateTo: string
}

export interface FilterOption {
  value: string
  label: string
}

/** Valeur du choix « Sans traitement » : aucun médicament ne porte un nom vide. */
export const NO_MEDOC = ''

export const CHOICE_KEYS: ChoiceKey[] = ['etats', 'intensites', 'medocs', 'symptomes', 'declencheurs', 'zones']

export const PERIODES: { value: Periode; label: string }[] = [
  { value: '', label: 'Toutes' },
  { value: '30j', label: '30 derniers jours' },
  { value: '3mois', label: '3 derniers mois' },
  { value: 'annee', label: 'Cette année' },
  { value: 'dates', label: 'Choisir les dates' },
]

const ETATS: FilterOption[] = [
  { value: 'en-cours', label: 'En cours' },
  { value: 'a-completer', label: 'À compléter' },
  { value: 'stoppee', label: 'Stoppée net' },
]

export function emptyFilters(): ListFilters {
  return {
    keyword: '', periode: '', dateFrom: '', dateTo: '',
    intensites: [], medocs: [], symptomes: [], declencheurs: [], zones: [], etats: [],
  }
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

function matchesKeyword(migraine: Migraine, keyword: string): boolean {
  const needle = normalize(keyword)
  const haystacks = [
    ...migraine.medocs.map((m) => m.nom),
    migraine.notes ?? '',
    ...migraine.declencheurs.map((d) => d.nom),
    zoneLabel(migraine.zone) ?? '',
    ...migraine.symptomes.map((s) => s.nom),
    migraine.intensiteParDefaut ? '' : intensityLabel(migraine.intensite),
    migraine.avortee ? 'avortée stoppée net' : '',
  ]
  return haystacks.some((h) => normalize(h).includes(needle))
}

/** Bornes de la période choisie, au format AAAA-MM-JJ (vide : pas de borne). */
export function periodBounds(f: Partial<ListFilters>, now: Date = new Date()): { from: string; to: string } {
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()]
  switch (f.periode) {
    case '30j':
      return { from: toISODate(new Date(y, m, d - 29)), to: '' }
    case '3mois': {
      // Le jour est borné à la fin du mois visé : 3 mois avant le 31 mai, c'est le 28 février.
      const lastDay = new Date(y, m - 2, 0).getDate()
      return { from: toISODate(new Date(y, m - 3, Math.min(d, lastDay))), to: '' }
    }
    case 'annee':
      return { from: `${y}-01-01`, to: '' }
    case '':
      return { from: '', to: '' }
    default:
      return { from: f.dateFrom ?? '', to: f.dateTo ?? '' }
  }
}

/** Choix auxquels une crise répond, rubrique par rubrique, avec leur libellé. */
function optionsOf(m: Migraine, key: ChoiceKey, now: Date): FilterOption[] {
  const byNom = (items: { nom: string }[]) => items.map(({ nom }) => ({ value: normalize(nom), label: nom.trim() }))
  switch (key) {
    case 'intensites': {
      if (m.intensiteParDefaut) return []
      const label = intensityLabel(m.intensite)
      return [{ value: label, label }]
    }
    case 'medocs':
      return m.medocs.length ? byNom(m.medocs) : [{ value: NO_MEDOC, label: 'Sans traitement' }]
    case 'symptomes':
    case 'declencheurs':
      return byNom(m[key])
    case 'zones':
      return m.zone ? [{ value: m.zone, label: ZONE_LABELS[m.zone] }] : []
    case 'etats':
      return ETATS.filter(({ value }) =>
        value === 'en-cours' ? m.heureFin === null
        : value === 'stoppee' ? !!m.avortee
        : stepMissingCount('when', m, now) + stepMissingCount('zone', m, now) > 0,
      )
  }
}

export function filterMigraines(
  migraines: Migraine[],
  filters: Partial<ListFilters>,
  now: Date = new Date(),
): Migraine[] {
  const keyword = filters.keyword?.trim()
  const { from, to } = periodBounds(filters, now)
  const active = CHOICE_KEYS.filter((k) => filters[k]?.length)
  return migraines.filter((m) => {
    if (keyword && !matchesKeyword(m, keyword)) return false
    if (from && m.date < from) return false
    if (to && m.date > to) return false
    return active.every((k) => optionsOf(m, k, now).some((o) => filters[k]!.includes(o.value)))
  })
}

const FIXED_ORDER: Partial<Record<ChoiceKey, string[]>> = {
  intensites: ['Légère', 'Modérée', 'Forte', 'Sévère'],
  zones: Object.keys(ZONE_LABELS),
  etats: ETATS.map((e) => e.value),
}

/**
 * Choix proposés dans une rubrique : ceux qui existent dans les crises, avec le nombre de crises
 * que donnerait chacun compte tenu des autres rubriques. Les plus fréquents viennent en premier.
 */
export function filterChoices(
  migraines: Migraine[],
  filters: ListFilters,
  key: ChoiceKey,
  now: Date = new Date(),
): (FilterOption & { count: number })[] {
  const choices = new Map<string, FilterOption & { count: number; total: number }>()
  const reachable = new Set(filterMigraines(migraines, { ...filters, [key]: [] }, now))
  for (const m of migraines) {
    const unique = new Map(optionsOf(m, key, now).map((o) => [o.value, o]))
    for (const [value, o] of unique) {
      const c = choices.get(value) ?? { ...o, count: 0, total: 0 }
      c.total += 1
      if (reachable.has(m)) c.count += 1
      choices.set(value, c)
    }
  }
  const order = FIXED_ORDER[key]
  return [...choices.values()]
    .sort((a, b) => (order ? order.indexOf(a.value) - order.indexOf(b.value) : b.total - a.total))
    .map(({ value, label, count }) => ({ value, label, count }))
}

export function periodLabel(f: ListFilters): string {
  if (f.periode !== 'dates') return PERIODES.find((p) => p.value === f.periode && p.value)?.label ?? ''
  const from = formatDateFr(f.dateFrom)
  const to = formatDateFr(f.dateTo)
  if (from && to) return `Du ${from} au ${to}`
  if (from) return `Depuis le ${from}`
  return to ? `Jusqu'au ${to}` : ''
}
