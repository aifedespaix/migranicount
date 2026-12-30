import type { Migraine, MedocFavori, CatalogTag } from '../types/migraine'

export interface MigrainesDiff {
  added: Migraine[]
  modified: Migraine[]
  removed: Migraine[]
}

export interface CatalogueDiff {
  total: number
  items: string[]
}

/** Ce que l'utilisateur lit d'une crise. Une fusion du catalogue faite sur un autre appareil renvoie
 *  toutes les crises concernées : une fois appliquée ici aussi, il n'y a rien de nouveau à signaler. */
export function sameMigraine(a: Migraine, b: Migraine): boolean {
  const ids = (tags: CatalogTag[]) => (tags ?? []).map((t) => t.id).sort()
  const view = (m: Migraine) =>
    JSON.stringify([
      m.date, m.heureDebut, m.heureFin || null, m.dateFin ?? null, m.evolution ?? null, m.intensite, !!m.intensiteParDefaut, m.activitesArretees ?? null, m.avortee, m.zone || null, m.notes || '',
      ids(m.symptomes), ids(m.declencheurs),
      (m.medocs ?? []).map((p) => [p.id, p.medocId, p.heure, p.jour ?? null, p.soulagement ?? null]),
    ])
  return view(a) === view(b)
}

export function computeMigrainesDiff(before: Migraine[], after: Migraine[]): MigrainesDiff {
  const beforeMap = new Map(before.map((m) => [m.id, m]))
  const afterMap = new Map(after.map((m) => [m.id, m]))

  const added: Migraine[] = []
  const modified: Migraine[] = []
  const removed: Migraine[] = []

  for (const [id, m] of afterMap) {
    const prev = beforeMap.get(id)
    if (!prev) {
      added.push(m)
    } else if (m.updatedAt !== prev.updatedAt && !sameMigraine(m, prev)) {
      modified.push(m)
    }
  }

  for (const [id, m] of beforeMap) {
    if (!afterMap.has(id)) removed.push(m)
  }

  return { added, modified, removed }
}

export function computeCatalogueDiff(
  beforeMedocs: MedocFavori[],
  afterMedocs: MedocFavori[],
  beforeDecl: CatalogTag[],
  afterDecl: CatalogTag[],
  beforeSympt: CatalogTag[],
  afterSympt: CatalogTag[],
): CatalogueDiff {
  const items: string[] = []

  const beforeMedocSet = new Set(beforeMedocs.map((f) => f.id))
  for (const m of afterMedocs) {
    if (!beforeMedocSet.has(m.id)) items.push(`${m.nom} ajouté au catalogue`)
  }

  const beforeDeclSet = new Set(beforeDecl.map((d) => d.id))
  for (const d of afterDecl) {
    if (!beforeDeclSet.has(d.id)) items.push(`Déclencheur « ${d.nom} » ajouté`)
  }

  const beforeSymptSet = new Set(beforeSympt.map((s) => s.id))
  for (const s of afterSympt) {
    if (!beforeSymptSet.has(s.id)) items.push(`Symptôme « ${s.nom} » ajouté`)
  }

  return { total: items.length, items }
}

function formatMigraineDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR')
}

/** Message pour ce qui a changé sur un autre appareil, vide s'il n'y a rien à dire. Les crises ajoutées ou
 *  modifiées n'y sont pas : la pastille de la liste les signale déjà. */
export function buildSyncMessage(removed: Migraine[], catalogue: CatalogueDiff): string {
  const total = removed.length + catalogue.total
  if (total === 0) return ''
  if (total === 1) {
    return removed.length ? `Crise du ${formatMigraineDate(removed[0].date)} supprimée depuis un autre appareil` : catalogue.items[0]
  }
  if (catalogue.total === 0) return `${removed.length} crises supprimées depuis un autre appareil`
  if (removed.length === 0) return `${catalogue.total} changements dans le catalogue depuis un autre appareil`
  return `${total} changements reçus d'un autre appareil`
}
