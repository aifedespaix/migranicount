import type { Migraine, MedocPris, CatalogTag } from '../types/migraine'
import { pairKey } from '../storage/duplicatesRepository'
import { normalizeNom } from '../lib/catalogTags'
import { formatDateFr } from './date'
import { isEndUnknown } from './ongoing'
import { plural } from './text'
import { zoneLabel } from './zone'

/** Remplacement d'un groupe de copies par une seule crise, qui porte l'identifiant de l'une d'elles. */
export interface DuplicateGroup {
  merged: Migraine
  originals: Migraine[]
}

/** Copies au contenu strictement identique, présentées comme un seul choix. */
export interface CopyVersion {
  migraine: Migraine
  count: number
}

/** Intensité préremplie : dans une copie ancienne, elle ne vaut pas une mesure. */
const DEFAULT_INTENSITY = 5
/** Deux crises qui débutent à moins d'une heure d'écart sont sans doute la même, notée deux fois. */
const CLOSE_START_MINUTES = 60

function distinct<T>(values: T[]): T[] {
  return [...new Set(values)]
}

const startMinutes = (m: Migraine): number => new Date(`${m.date}T${m.heureDebut}:00`).getTime() / 60_000
const byRecent = (a: Migraine, b: Migraine): number => (a.updatedAt < b.updatedAt ? 1 : -1)
const knownEnd = (m: Migraine): string | null => (isEndUnknown(m) || m.heureFin === null ? null : `${m.dateFin ?? ''} ${m.heureFin}`.trim())
/** Heure et date de fin vont ensemble : les prendre à deux copies différentes fausserait la durée. */
const endFields = (m: Migraine) => ({ heureFin: m.heureFin, dateFin: m.dateFin })
const measuredIntensity = (m: Migraine): number | null =>
  m.intensiteParDefaut || m.intensite === DEFAULT_INTENSITY ? null : m.intensite
const notesOf = (m: Migraine): string => (m.notes ?? '').trim()

/** La valeur sur laquelle s'accordent toutes les copies qui en ont une. */
function agreed<T>(values: (T | null)[]): T | null {
  const known = distinct(values.filter((v): v is T => v !== null))
  return known.length === 1 ? known[0] : null
}

/** Notes saisies au fil de l'eau : chaque copie contient le début de la suivante. Null si elles divergent. */
function longestNotes(copies: Migraine[]): string | null {
  const notes = copies.map(notesOf)
  const longest = notes.reduce((max, n) => (n.length > max.length ? n : max), '')
  return notes.every((n) => longest.includes(n)) ? longest : null
}

function unionTags(lists: CatalogTag[][]): CatalogTag[] {
  const byNom = new Map<string, CatalogTag>()
  for (const t of lists.flat()) if (!byNom.has(normalizeNom(t.nom))) byNom.set(normalizeNom(t.nom), t)
  return [...byNom.values()]
}

function unionMedocs(kept: Migraine, others: Migraine[]): MedocPris[] {
  const out = kept.medocs.map((p) => ({ ...p }))
  for (const p of others.flatMap((m) => m.medocs)) {
    const same = out.find(
      (o) => o.id === p.id || (o.heure === p.heure && o.jour === p.jour && normalizeNom(o.nom) === normalizeNom(p.nom)),
    )
    if (!same) out.push({ ...p })
    else if (!same.soulagement && p.soulagement) same.soulagement = p.soulagement
  }
  return out.sort((a, b) => (a.heure < b.heure ? -1 : a.heure > b.heure ? 1 : 0))
}

/** Complète une crise avec ce que ses copies contiennent en plus. Ce qu'elle indique déjà n'est jamais remplacé. */
export function completeFrom(kept: Migraine, others: Migraine[]): Migraine {
  const all = [kept, ...others]
  const end = agreed(others.map(knownEnd))
  const ending = knownEnd(kept) !== null ? kept
    : (end !== null && others.find((m) => knownEnd(m) === end))
      || (kept.heureFin === null && others.find((m) => m.heureFin !== null && m.heureDebut === kept.heureDebut))
      || kept
  const activites = kept.activitesArretees ?? agreed(others.map((m) => m.activitesArretees ?? null))
  const intensite = measuredIntensity(kept) ?? agreed(others.map(measuredIntensity))
  return {
    ...kept,
    ...endFields(ending),
    evolution: kept.evolution ?? others.find((m) => m.evolution)?.evolution,
    zone: kept.zone ?? agreed(others.map((m) => m.zone)),
    avortee: kept.avortee || agreed(others.map((m) => m.avortee || null)) || false,
    notes: longestNotes(all) ?? (notesOf(kept) || agreed(others.map((m) => notesOf(m) || null)) || ''),
    intensite: intensite ?? kept.intensite,
    intensiteParDefaut: (intensite === null && all.every((m) => m.intensiteParDefaut)) || undefined,
    ...(activites === null ? {} : { activitesArretees: activites }),
    medocs: unionMedocs(kept, others),
    symptomes: unionTags(all.map((m) => m.symptomes)),
    declencheurs: unionTags(all.map((m) => m.declencheurs)),
  }
}

/** Fusionne des copies de même début, ou renvoie null si elles se contredisent. */
export function mergeCopies(copies: Migraine[]): Migraine | null {
  const conflicts = (values: unknown[]) => distinct(values.filter(Boolean)).length > 1
  if (
    conflicts(copies.map((m) => `${m.date} ${m.heureDebut}`)) ||
    conflicts(copies.map(knownEnd)) ||
    conflicts(copies.map((m) => m.zone)) ||
    conflicts(copies.map((m) => m.avortee)) ||
    distinct(copies.map((m) => m.activitesArretees ?? null).filter((v) => v !== null)).length > 1 ||
    conflicts(copies.map((m) => m.evolution && JSON.stringify(m.evolution))) ||
    conflicts(copies.map(measuredIntensity)) ||
    longestNotes(copies) === null
  ) return null
  const [base, ...rest] = [...copies].sort(byRecent)
  return completeFrom(base, rest)
}

function sameCrisis(a: Migraine, b: Migraine): boolean {
  if (Math.abs(startMinutes(a) - startMinutes(b)) < CLOSE_START_MINUTES) return true
  // Une prise a un identifiant unique : deux crises qui la partagent sont des copies, même si
  // l'heure de début a été corrigée dans l'une d'elles.
  return a.medocs.some((p) => p.id && b.medocs.some((q) => q.id === p.id))
}

/** Groupes de crises probablement enregistrées plusieurs fois, du plus récent au plus ancien. */
export function findDuplicates(migraines: Migraine[], distinctPairs: string[] = []): Migraine[][] {
  const excluded = new Set(distinctPairs)
  const groups: Migraine[][] = []
  for (const m of migraines) {
    const linked = groups.filter((g) => g.some((o) => !excluded.has(pairKey(o.id, m.id)) && sameCrisis(o, m)))
    for (const g of linked) groups.splice(groups.indexOf(g), 1)
    groups.push([...linked.flat(), m])
  }
  return groups
    .filter((g) => g.length > 1)
    .map((g) => g.sort((a, b) => startMinutes(a) - startMinutes(b)))
    .sort((a, b) => startMinutes(b[0]) - startMinutes(a[0]))
}

/** Une ligne de comparaison par information. Texte vide : non renseigné. */
export function describeCopy(m: Migraine): Record<string, string> {
  const tags = (l: CatalogTag[]) => l.map((t) => t.nom).sort((a, b) => a.localeCompare(b, 'fr')).join(', ')
  const relief = { oui: ' (soulagé)', partiel: ' (soulagé en partie)', non: ' (pas soulagé)' }
  return {
    Début: m.heureDebut,
    Fin: m.heureFin === null ? 'en cours' : (knownEnd(m) === null ? '' : `${m.dateFin ? `${formatDateFr(m.dateFin)} ` : ''}${m.heureFin}`),
    Intensité: m.intensiteParDefaut ? '' : `${m.intensite}/10`,
    'Activités arrêtées': m.activitesArretees == null ? '' : m.activitesArretees ? 'oui' : 'non',
    'Suivi dans le temps': m.evolution ? plural(new Set([...Object.keys(m.evolution.intensites), ...Object.values(m.evolution.symptomes).flat().map(String)]).size, 'moment') : '',
    Traitement: m.medocs.map((p) => `${p.nom} à ${p.heure}${p.soulagement ? relief[p.soulagement] : ''}`).join(', '),
    Symptômes: tags(m.symptomes),
    Zone: zoneLabel(m.zone) ?? '',
    Déclencheurs: tags(m.declencheurs),
    'Stoppée net': m.avortee === 'probable' ? 'probable' : m.avortee ? 'oui' : '',
    Notes: notesOf(m),
  }
}

function completeness(m: Migraine): number {
  const { Traitement: _t, Symptômes: _s, Déclencheurs: _d, Fin, ...rest } = describeCopy(m)
  return (
    m.medocs.length + m.symptomes.length + m.declencheurs.length +
    (Fin && Fin !== 'en cours' ? 1 : 0) + Object.values(rest).filter(Boolean).length
  )
}

/** Versions différentes d'un groupe, de la plus complète à la moins complète. */
export function copyVersions(copies: Migraine[]): CopyVersion[] {
  const byContent = new Map<string, CopyVersion>()
  for (const m of [...copies].sort(byRecent)) {
    const key = JSON.stringify([m.date, describeCopy(m)])
    const known = byContent.get(key)
    if (known) known.count += 1
    else byContent.set(key, { migraine: m, count: 1 })
  }
  return [...byContent.values()].sort((a, b) => completeness(b.migraine) - completeness(a.migraine))
}

/** Ce que `completed` apporte à `kept`, en mots. */
export function additions(kept: Migraine, completed: Migraine): string[] {
  const parts: string[] = []
  const added = (key: 'medocs' | 'symptomes' | 'declencheurs') => completed[key].length - kept[key].length
  if (completed.heureFin && knownEnd(completed) !== knownEnd(kept)) parts.push(`fin à ${completed.heureFin}`)
  if (completed.evolution && !kept.evolution) parts.push('suivi dans le temps')
  if (completed.intensite !== kept.intensite) parts.push(`intensité ${completed.intensite}/10`)
  if ((completed.activitesArretees ?? null) !== (kept.activitesArretees ?? null)) parts.push('activités arrêtées ou non')
  if (added('medocs')) parts.push(plural(added('medocs'), 'prise'))
  if (completed.medocs.some((p) => p.soulagement && kept.medocs.some((k) => k.id === p.id && !k.soulagement)))
    parts.push('soulagement')
  if (added('symptomes')) parts.push(plural(added('symptomes'), 'symptôme'))
  if (completed.zone !== kept.zone) parts.push(`zone ${zoneLabel(completed.zone)?.toLowerCase()}`)
  if (added('declencheurs')) parts.push(plural(added('declencheurs'), 'déclencheur'))
  if (completed.avortee !== kept.avortee) parts.push('stoppée net')
  if (notesOf(completed) !== notesOf(kept)) parts.push('notes')
  return parts
}
