import type { Migraine, MedocPris, CatalogTag } from '../types/migraine'

/** Copies d'une même crise : `merged` conserve l'identifiant de la version la plus récente. */
export interface DuplicateGroup {
  merged: Migraine
  originals: Migraine[]
}

export interface DuplicateReport {
  /** Copies compatibles, fusionnables sans rien perdre. */
  mergeable: DuplicateGroup[]
  /** Copies qui se contredisent : laissées au choix de l'utilisateur. */
  conflicting: Migraine[][]
}

/** Intensité préremplie : dans une copie ancienne, elle ne vaut pas une mesure. */
const DEFAULT_INTENSITY = 5

function distinct<T>(values: T[]): T[] {
  return [...new Set(values)]
}

function unionTags(lists: CatalogTag[][]): CatalogTag[] {
  return [...new Map(lists.flat().map((t) => [t.id, t])).values()]
}

function unionMedocs(copies: Migraine[]): MedocPris[] {
  // Copies de la plus récente à la plus ancienne : la première version d'une prise l'emporte,
  // complétée par un soulagement renseigné ailleurs.
  const byId = new Map<string, MedocPris>()
  for (const p of copies.flatMap((m) => m.medocs)) {
    const kept = byId.get(p.id)
    if (!kept) byId.set(p.id, { ...p })
    else if (!kept.soulagement && p.soulagement) kept.soulagement = p.soulagement
  }
  return [...byId.values()].sort((a, b) => (a.heure < b.heure ? -1 : a.heure > b.heure ? 1 : 0))
}

/** Fusionne des copies, ou renvoie null si elles se contredisent. */
function mergeCopies(copies: Migraine[]): Migraine | null {
  const recent = [...copies].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  const base = recent[0]

  // Une fin égale au début signifie « fin non renseignée ».
  const fins = distinct(recent.map((m) => m.heureFin).filter((f) => f !== null && f !== base.heureDebut))
  const zones = distinct(recent.map((m) => m.zone).filter((z) => z !== null))
  const avortees = distinct(recent.map((m) => m.avortee).filter(Boolean))
  const notes = distinct(recent.map((m) => (m.notes ?? '').trim()).filter(Boolean))
  const intensites = distinct(recent.map((m) => m.intensite).filter((i) => i !== DEFAULT_INTENSITY))

  // Notes saisies au fil de l'eau : chaque copie contient le début de la suivante.
  const longest = notes.reduce((max, n) => (n.length > max.length ? n : max), '')
  const notesCompatible = notes.every((n) => longest.includes(n))

  if ([fins, zones, avortees, intensites].some((v) => v.length > 1) || !notesCompatible) return null

  return {
    ...base,
    heureFin: fins[0] ?? recent.find((m) => m.heureFin !== null)?.heureFin ?? null,
    zone: zones[0] ?? null,
    avortee: avortees[0] ?? false,
    notes: longest,
    intensite: intensites[0] ?? base.intensite,
    intensiteParDefaut: recent.every((m) => m.intensiteParDefaut) || undefined,
    medocs: unionMedocs(recent),
    symptomes: unionTags(recent.map((m) => m.symptomes)),
    declencheurs: unionTags(recent.map((m) => m.declencheurs)),
  }
}

/** Deux entrées à la même date et à la même minute de début décrivent la même crise. */
export function findDuplicates(migraines: Migraine[]): DuplicateReport {
  const byStart = new Map<string, Migraine[]>()
  for (const m of migraines) {
    const key = `${m.date} ${m.heureDebut}`
    byStart.set(key, [...(byStart.get(key) ?? []), m])
  }
  const report: DuplicateReport = { mergeable: [], conflicting: [] }
  for (const key of [...byStart.keys()].sort().reverse()) {
    const copies = byStart.get(key)!
    if (copies.length < 2) continue
    const merged = mergeCopies(copies)
    if (merged) report.mergeable.push({ merged, originals: copies })
    else report.conflicting.push(copies)
  }
  return report
}
