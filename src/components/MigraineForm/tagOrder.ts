import { normalizeSearch } from './medocSearch'
import type { CatalogTag, Migraine } from '../../types/migraine'

type TagField = 'symptomes' | 'declencheurs'

/** Les plus souvent choisis d'abord ; à égalité, l'ordre du catalogue est gardé. */
export function byUsage(tags: CatalogTag[], migraines: Migraine[], field: TagField): CatalogTag[] {
  const uses = new Map<string, number>()
  for (const m of migraines) {
    for (const t of m[field] ?? []) uses.set(t.id, (uses.get(t.id) ?? 0) + 1)
  }
  return [...tags].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0))
}

export interface TagMatches {
  matches: CatalogTag[]
  /** Le tag qui porte exactement ce nom : on le choisit au lieu d'en créer un second. */
  exact?: CatalogTag
}

export function matchTags(query: string, tags: CatalogTag[]): TagMatches {
  const q = normalizeSearch(query)
  if (!q) return { matches: tags }
  return {
    matches: tags.filter((t) => normalizeSearch(t.nom).includes(q)),
    exact: tags.find((t) => normalizeSearch(t.nom) === q),
  }
}
