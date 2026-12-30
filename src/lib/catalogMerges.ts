import { normalizeNom } from './catalogTags'
import type { Migraine, CatalogTag, Evolution, MedocPris } from '../types/migraine'
import type { CatalogType, Tombstone, TombstoneEntityType } from '../types/sync'

/**
 * Fusion d'éléments du catalogue : « l'élément `from` est désormais `to` ».
 *
 * Supprimer `from` et corriger les crises ne suffit pas : un appareil resté hors ligne peut renvoyer
 * plus tard une crise qui parle encore de `from`. La correspondance est donc gardée et synchronisée,
 * et chaque crise la traverse à son arrivée et à son enregistrement. Elle n'est jamais effacée :
 * annuler une fusion recrée l'élément sous un nouvel id.
 */
export interface CatalogMerge {
  type: CatalogType
  from: string
  to: string
  /** Nom de l'élément gardé, au moment de la fusion. */
  nom: string
}

export const CATALOG_TYPES: CatalogType[] = ['medoc', 'symptome', 'declencheur']

export function mergeEntityType(type: CatalogType): TombstoneEntityType {
  return `fusion-${type}`
}

export function encodeMerge(from: string, to: string, nom: string): string {
  return [from, to, encodeURIComponent(nom)].join('>')
}

export function decodeMerges(tombstones: Tombstone[]): CatalogMerge[] {
  return tombstones
    .filter((t) => t.entityType.startsWith('fusion-'))
    // Le même élément fusionné différemment sur deux appareils : la fusion la plus récente l'emporte partout.
    .sort((a, b) => a.deletedAt.localeCompare(b.deletedAt) || a.entityId.localeCompare(b.entityId))
    .flatMap((t) => {
      const [from, to, nom] = t.entityId.split('>')
      if (!from || !to || from === to) return []
      return [{ type: t.entityType.slice('fusion-'.length) as CatalogType, from, to, nom: decodeURIComponent(nom ?? '') }]
    })
}

export type MergeResolver = (type: CatalogType, id: string) => { id: string; nom: string } | null

/** Suit les fusions successives (A dans B, puis B dans C). Renvoie null si l'élément n'a pas été fusionné. */
export function mergeResolver(merges: CatalogMerge[]): MergeResolver {
  const byFrom = new Map(merges.map((m) => [`${m.type}:${m.from}`, m]))
  return (type, id) => {
    let found: CatalogMerge | null = null
    const seen = new Set<string>([id])
    for (let next = byFrom.get(`${type}:${id}`); next; next = byFrom.get(`${type}:${next.to}`)) {
      // A dans B sur un appareil et B dans A sur l'autre : s'arrêter au même élément, d'où qu'on parte.
      if (seen.has(next.to)) return cycleEnd(byFrom, type, next.to)
      seen.add(next.to)
      found = next
    }
    return found && { id: found.to, nom: found.nom }
  }
}

function cycleEnd(byFrom: Map<string, CatalogMerge>, type: CatalogType, start: string) {
  const cycle = [byFrom.get(`${type}:${start}`)!]
  while (cycle[cycle.length - 1].to !== start) cycle.push(byFrom.get(`${type}:${cycle[cycle.length - 1].to}`)!)
  const last = cycle.sort((a, b) => a.to.localeCompare(b.to))[0]
  return { id: last.to, nom: last.nom }
}

type WithRefs = Pick<Migraine, 'medocs' | 'symptomes' | 'declencheurs'> & Partial<Pick<Migraine, 'evolution'>>

function resolveTags(tags: CatalogTag[], type: CatalogType, resolve: MergeResolver): CatalogTag[] {
  if (!tags.some((t) => resolve(type, t.id))) return tags
  const out = new Map<string, CatalogTag>()
  for (const t of tags) {
    const target = resolve(type, t.id) ?? t
    if (!out.has(target.id)) out.set(target.id, { id: target.id, nom: target.nom || t.nom })
  }
  return [...out.values()]
}

/** Ce qui relie une prise à son médicament. Les plus anciennes n'ont pas d'id, seulement un nom. */
export function priseRef(p: Pick<MedocPris, 'medocId' | 'nom'>): string {
  return p.medocId ?? `nom:${encodeURIComponent(normalizeNom(p.nom))}`
}

function resolvePrise(p: MedocPris, resolve: MergeResolver): MedocPris {
  const target = resolve('medoc', priseRef(p))
  if (!target) return p
  const nom = target.nom || p.nom
  const nomOrigine = p.nomOrigine ?? (p.nom !== nom ? p.nom : undefined)
  return { ...p, medocId: target.id, nom, ...(nomOrigine ? { nomOrigine } : {}) }
}

/** La crise, avec les éléments fusionnés remplacés. Renvoie le même objet s'il n'y a rien à changer. */
/** Deux symptômes réunis étaient là aux moments de l'un ou de l'autre. */
function resolveEvolution(evolution: Evolution, tags: CatalogTag[], resolve: MergeResolver): Evolution {
  const limits = new Map<string, number[] | null>()
  for (const t of tags) {
    const id = resolve('symptome', t.id)?.id ?? t.id
    const own = evolution.symptomes[t.id]?.length ? evolution.symptomes[t.id] : null
    const known = limits.get(id)
    limits.set(id, known === undefined ? own : known && own ? [...new Set([...known, ...own])].sort((a, b) => a - b) : null)
  }
  const symptomes = Object.fromEntries([...limits].filter((e): e is [string, number[]] => e[1] !== null))
  return { ...evolution, symptomes }
}

export function resolveRefs<T extends WithRefs>(m: T, resolve: MergeResolver): T {
  const symptomes = resolveTags(m.symptomes ?? [], 'symptome', resolve)
  const declencheurs = resolveTags(m.declencheurs ?? [], 'declencheur', resolve)
  const prises = m.medocs ?? []
  const medocs = prises.map((p) => resolvePrise(p, resolve))
  const changed =
    (m.symptomes && symptomes !== m.symptomes) ||
    (m.declencheurs && declencheurs !== m.declencheurs) ||
    medocs.some((p, i) => p !== prises[i])
  if (!changed) return m
  const out = { ...m, symptomes, declencheurs, medocs }
  if (m.evolution && symptomes !== m.symptomes) out.evolution = resolveEvolution(m.evolution, m.symptomes, resolve)
  return out
}
