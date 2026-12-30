import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useMigrainesStore } from './migraines'
import { useMedocsFavorisStore } from './medocsFavoris'
import { useSymptomesStore } from './symptomes'
import { useDeclencheursStore } from './declencheurs'
import { currentCatalogId, recordMerge } from '../storage/migraineRepository'
import { addMergeRecord, dropMergeRecord, listMergeRecords, type MergeRecord } from '../storage/catalogMergesRepository'
import { priseRef } from '../lib/catalogMerges'
import { mergeTreatmentPeriods } from '../lib/periodMerge'
import { pb } from '../lib/pocketbase'
import { enqueue } from '../lib/syncOutbox'
import { findCatalogDuplicates, type CatalogEntry } from '../utils/catalogDuplicates'
import { newId } from '../utils/uuid'
import type { CatalogTag, MedocFavori, MedocPris, Migraine } from '../types/migraine'
import type { CatalogType } from '../types/sync'

/** Champs d'une fiche de médicament que l'on choisit à la fusion. */
export const MEDOC_FIELDS = [
  'description', 'posologieParJour', 'intervalleHeures', 'isLongTermTreatment', 'expectedEffects', 'sideEffects',
] as const
export type MedocField = (typeof MEDOC_FIELDS)[number]
export type MedocChoices = Partial<Pick<MedocFavori, MedocField>>

export interface MergeEntry extends CatalogEntry {
  /** Faux si l'élément n'est plus au catalogue : il ne reste que dans des crises. */
  inCatalog: boolean
  crises: number
  medoc?: MedocFavori
}

const TAG_FIELD = { symptome: 'symptomes', declencheur: 'declencheurs' } as const

function refsOf(m: Migraine, type: CatalogType): { id: string; nom: string }[] {
  if (type === 'medoc') return (m.medocs ?? []).map((p) => ({ id: priseRef(p), nom: p.nom }))
  return m[TAG_FIELD[type]] ?? []
}

export const useCatalogMergeStore = defineStore('catalogMerge', () => {
  const migraines = useMigrainesStore()
  const medocs = useMedocsFavorisStore()
  const symptomes = useSymptomesStore()
  const declencheurs = useDeclencheursStore()
  const history = ref<MergeRecord[]>(listMergeRecords())

  function catalogue(type: CatalogType): MergeEntry[] {
    if (type === 'medoc') {
      return medocs.favoris.map((f) => ({ id: f.id, nom: f.nom, medoc: f, inCatalog: true, crises: 0 }))
    }
    const store = type === 'symptome' ? symptomes : declencheurs
    const tags = type === 'symptome' ? symptomes.symptomes() : declencheurs.tags()
    return tags.map((t) => ({ ...t, isDefault: store.isDefault(t.id), inCatalog: true, crises: 0 }))
  }

  /** Catalogue, plus ce qui n'existe que dans des crises : sans cela, les statistiques compteraient
   *  encore à part un médicament retiré du catalogue. */
  function listEntries(type: CatalogType): MergeEntry[] {
    const byId = new Map(catalogue(type).map((e) => [e.id, e]))
    for (const m of migraines.migraines) {
      for (const [id, nom] of new Map(refsOf(m, type).map((r) => [r.id, r.nom]))) {
        const entry = byId.get(id) ?? { id, nom, inCatalog: false, crises: 0 }
        entry.crises += 1
        byId.set(id, entry)
      }
    }
    return [...byId.values()]
  }

  const entries = {
    medoc: computed(() => listEntries('medoc')),
    symptome: computed(() => listEntries('symptome')),
    declencheur: computed(() => listEntries('declencheur')),
  }
  const groups = {
    medoc: computed(() => findCatalogDuplicates(entries.medoc.value, 'medoc', migraines.distinctPairs)),
    symptome: computed(() => findCatalogDuplicates(entries.symptome.value, 'symptome', migraines.distinctPairs)),
    declencheur: computed(() => findCatalogDuplicates(entries.declencheur.value, 'declencheur', migraines.distinctPairs)),
  }

  function createTag(type: 'symptome' | 'declencheur', tag: CatalogTag): void {
    if (type === 'symptome') symptomes.restore(tag)
    else declencheurs.restore(tag)
  }

  function removeFromCatalogue(type: CatalogType, id: string): void {
    if (type === 'medoc') medocs.deleteMedoc(id)
    else if (type === 'symptome') symptomes.remove(id)
    else declencheurs.deleteCustom(id)
  }

  function alias(type: CatalogType, from: string, to: CatalogTag): void {
    const tombstone = recordMerge(type, from, to)
    if (pb.authStore.isValid) enqueue({ type: 'tombstone-push', tombstone })
  }

  /** Médicament gardé, complété par les autres : ce qui est déjà renseigné ou choisi l'emporte. */
  function mergedMedoc(kept: MedocFavori, others: MedocFavori[], choices: MedocChoices): MedocFavori {
    const out: MedocFavori = { ...kept }
    for (const field of MEDOC_FIELDS) {
      const value = field in choices ? choices[field] : [kept, ...others].map((m) => m[field]).find(Boolean)
      Object.assign(out, { [field]: value || undefined })
    }
    out.usageCount = [kept, ...others].reduce((sum, m) => sum + (m.usageCount ?? 0), 0)
    const periods = others.reduce(
      (all, m) => mergeTreatmentPeriods(all, m.treatmentPeriods ?? []),
      kept.treatmentPeriods ?? [],
    )
    if (periods.length) out.treatmentPeriods = periods
    return out
  }

  /** Remplace `others` par `kept` dans le catalogue et dans toutes les crises. */
  function merge(type: CatalogType, kept: MergeEntry, others: MergeEntry[], choices: MedocChoices = {}): MergeRecord {
    const toMedoc = (e: MergeEntry): MedocFavori => e.medoc ?? { id: e.id, nom: e.nom, usageCount: 0 }
    let target: MedocFavori | CatalogTag = type === 'medoc' ? toMedoc(kept) : { id: kept.id, nom: kept.nom }
    let replaced = others
    if (!kept.inCatalog) {
      // Retiré du catalogue, il y revient sous un nouvel id : l'ancien est marqué supprimé sur tous les appareils.
      target = { ...target, id: newId() }
      replaced = [kept, ...others]
    }
    const before = target
    const after = type === 'medoc'
      ? mergedMedoc(target as MedocFavori, others.map(toMedoc), choices)
      : target

    const ids = new Set([target.id, ...replaced.map((e) => e.id)])
    const gone = new Set(replaced.map((e) => e.id))
    const affected = new Set(migraines.migraines.filter((m) => refsOf(m, type).some((r) => gone.has(r.id))))
    const record: MergeRecord = {
      id: newId(),
      type,
      mergedAt: new Date().toISOString(),
      before,
      after,
      created: !kept.inCatalog,
      removed: replaced.map((e) => ({ item: type === 'medoc' ? toMedoc(e) : { id: e.id, nom: e.nom }, inCatalog: e.inCatalog })),
      tags: {},
      prises: {},
    }
    for (const m of affected) {
      if (type === 'medoc') record.prises[m.id] = m.medocs.filter((p) => ids.has(priseRef(p)))
      else record.tags[m.id] = m[TAG_FIELD[type]].filter((t) => ids.has(t.id))
    }
    // D'abord de quoi revenir en arrière, puis la correspondance : une interruption ne fait rien perdre,
    // et la prochaine synchronisation termine le travail.
    addMergeRecord(record)
    history.value = listMergeRecords()

    for (const e of replaced) alias(type, e.id, target)
    // Avant de remettre l'élément gardé au catalogue, qui n'accepte pas deux fois le même nom.
    for (const e of others) if (e.inCatalog) removeFromCatalogue(type, e.id)
    if (type === 'medoc') {
      if (kept.inCatalog) medocs.replace(after as MedocFavori)
      else medocs.restore(after as MedocFavori)
    } else if (!kept.inCatalog) {
      createTag(type, target)
    }
    // L'enregistrement remplace lui-même les éléments fusionnés ; il ne reste qu'à compléter les prises.
    for (const m of migraines.migraines) {
      const next = type === 'medoc' ? { ...m, medocs: m.medocs.map((p) => completePrise(p, ids, after as MedocFavori)) } : m
      if (affected.has(m) || (type === 'medoc' && next.medocs.some((p, i) => p !== m.medocs[i]))) {
        if (!affected.has(m)) record.prises[m.id] = m.medocs.filter((p) => ids.has(priseRef(p)))
        migraines.save(next)
      }
    }
    dropMergeRecord(record.id)
    addMergeRecord(record)
    history.value = listMergeRecords()
    return record
  }

  /** Renseigne la fiche d'une prise à partir du médicament gardé, sans écraser ce qui y est noté. */
  function completePrise(p: MedocPris, ids: Set<string>, medoc: MedocFavori): MedocPris {
    if (!ids.has(priseRef(p))) return p
    const description = p.description || medoc.description
    const posologieParJour = p.posologieParJour ?? medoc.posologieParJour
    const intervalleHeures = p.intervalleHeures ?? medoc.intervalleHeures
    const same =
      description === p.description && posologieParJour === p.posologieParJour && intervalleHeures === p.intervalleHeures
    return same ? p : { ...p, description, posologieParJour, intervalleHeures }
  }

  /** Sépare à nouveau les éléments. Ils reviennent sous un nouvel id : l'ancien reste remplacé, pour
   *  qu'un appareil en retard ne défasse rien. Les crises modifiées depuis gardent leurs changements. */
  function undo(record: MergeRecord): void {
    const { type } = record
    // L'élément gardé a pu être fusionné à son tour depuis.
    const keptId = currentCatalogId(type, record.after.id)
    const restored = new Map<string, string>()
    if (record.created && keptId === record.after.id) removeFromCatalogue(type, keptId)
    for (const { item, inCatalog } of record.removed) {
      const id = newId()
      restored.set(item.id, id)
      if (!inCatalog) continue
      if (type === 'medoc') {
        medocs.restore({
          ...(item as MedocFavori),
          id,
          treatmentPeriods: (item as MedocFavori).treatmentPeriods?.map((p) => ({ ...p, id: newId() })),
        })
      } else {
        createTag(type, { ...item, id })
      }
    }
    if (type === 'medoc') {
      const current = medocs.favoris.find((f) => f.id === record.after.id)
      const details = (m: MedocFavori) => JSON.stringify([m.nom, ...MEDOC_FIELDS.map((f) => m[f] ?? null)])
      if (current && !record.created && details(current) === details(record.after as MedocFavori)) {
        const added = new Set(record.removed.flatMap((r) => ((r.item as MedocFavori).treatmentPeriods ?? []).map((p) => p.id)))
        medocs.replace({
          ...(record.before as MedocFavori),
          treatmentPeriods: current.treatmentPeriods?.filter((p) => !added.has(p.id)),
        })
      }
    }
    const newIdOf = (id: string) => restored.get(id) ?? id
    if (type === 'medoc') {
      for (const [migraineId, prises] of Object.entries(record.prises)) {
        const m = migraines.getById(migraineId)
        if (!m) continue
        const originals = new Map(prises.map((p) => [p.id, p]))
        migraines.save({
          ...m,
          medocs: m.medocs.map((p) => {
            const was = originals.get(p.id)
            if (!was || p.medocId !== keptId) return p
            const { nomOrigine: _nomOrigine, ...rest } = p
            return {
              ...rest,
              medocId: newIdOf(priseRef(was)),
              nom: was.nom,
              description: was.description,
              posologieParJour: was.posologieParJour,
              intervalleHeures: was.intervalleHeures,
              ...(was.nomOrigine ? { nomOrigine: was.nomOrigine } : {}),
            }
          }),
        })
      }
    } else {
      const field = TAG_FIELD[type]
      for (const [migraineId, tags] of Object.entries(record.tags)) {
        const m = migraines.getById(migraineId)
        if (!m?.[field].some((t) => t.id === keptId)) continue
        const back = tags.map((t) => ({ ...t, id: newIdOf(t.id) }))
        migraines.save({ ...m, [field]: m[field].flatMap((t) => (t.id === keptId ? back : [t])) })
      }
    }
    dropMergeRecord(record.id)
    history.value = listMergeRecords()
  }

  return { entries, groups, history, merge, undo }
})
