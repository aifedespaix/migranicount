import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { listMigraines, saveMigraine, deleteMigraine, getMigraine, recordTombstone, restoreMigraine } from '../storage/migraineRepository'
import { useUnseenStore } from './unseen'
import { pb } from '../lib/pocketbase'
import { enqueue } from '../lib/syncOutbox'
import {
  addRemovedCopies, dropRemovedCopies, listDistinctPairs, listRemovedCopies, markDistinct, unmarkDistinct,
  type RemovedCopies,
} from '../storage/duplicatesRepository'
import { findDuplicates } from '../utils/duplicates'
import { newId } from '../utils/uuid'
import type { Migraine } from '../types/migraine'
import type { DuplicateGroup } from '../utils/duplicates'

type MigraineInput = Omit<Migraine, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

export const useMigrainesStore = defineStore('migraines', () => {
  const migraines = ref<Migraine[]>(listMigraines())
  const distinctPairs = ref<string[]>(listDistinctPairs())
  const removedCopies = ref<RemovedCopies[]>(listRemovedCopies())
  const duplicates = computed(() => findDuplicates(migraines.value, distinctPairs.value))

  function save(input: MigraineInput): Migraine {
    const result = saveMigraine(input)
    useUnseenStore().forget(result.id)
    migraines.value = listMigraines()
    if (pb.authStore.isValid) enqueue({ type: 'migraine-upsert', migraine: result })
    return result
  }

  function remove(id: string): void {
    deleteMigraine(id)
    useUnseenStore().forget(id)
    const tombstone = recordTombstone('migraine', id)
    migraines.value = listMigraines()
    if (pb.authStore.isValid) enqueue({ type: 'migraine-delete', id, tombstone })
  }

  function restore(m: Migraine): void {
    const saved = restoreMigraine(m)
    migraines.value = listMigraines()
    if (pb.authStore.isValid) {
      enqueue({ type: 'migraine-upsert', migraine: saved })
      enqueue({ type: 'tombstone-clear', entityType: 'migraine', entityId: saved.id })
    }
  }

  /** Remet une crise existante dans un état antérieur. Passe par `save` pour dater la modification,
   *  sinon la synchronisation garderait la version annulée. */
  function revertTo(m: Migraine): void {
    save({ ...m, notes: m.notes ?? '', intensiteParDefaut: m.intensiteParDefaut, activitesArretees: m.activitesArretees, dateFin: m.dateFin, evolution: m.evolution })
  }

  /** Remplace chaque groupe de copies par la crise retenue. Renvoie la fonction d'annulation. */
  function mergeDuplicates(groups: DuplicateGroup[]): () => void {
    const entryIds: string[] = []
    for (const { merged, originals } of groups) {
      const copies = originals.filter((m) => m.id !== merged.id)
      // Mises de côté avant la suppression : une interruption entre les deux ne fait rien perdre.
      const entry = { id: newId(), removedAt: new Date().toISOString(), copies }
      addRemovedCopies(entry)
      entryIds.push(entry.id)
      save(merged)
      for (const m of copies) remove(m.id)
    }
    removedCopies.value = listRemovedCopies()
    return () => {
      for (const { merged, originals } of groups) {
        for (const m of originals) {
          if (m.id === merged.id) revertTo(m)
          else restore(m)
        }
      }
      entryIds.forEach(dropRemovedCopies)
      removedCopies.value = listRemovedCopies()
    }
  }

  /** Remet dans la liste des copies retirées. La crise gardée reste telle qu'elle est aujourd'hui. */
  function recoverCopies(entry: RemovedCopies): void {
    entry.copies.forEach(restore)
    dropRemovedCopies(entry.id)
    removedCopies.value = listRemovedCopies()
  }

  /** Ces crises sont bien différentes : ne plus les signaler. Renvoie la fonction d'annulation. */
  function keepAllDistinct(ids: string[]): () => void {
    markDistinct(ids)
    distinctPairs.value = listDistinctPairs()
    return () => {
      unmarkDistinct(ids)
      distinctPairs.value = listDistinctPairs()
    }
  }

  function getById(id: string): Migraine | undefined {
    return getMigraine(id)
  }

  function refresh(): void {
    migraines.value = listMigraines()
  }

  return {
    migraines, duplicates, distinctPairs, removedCopies, save, remove, restore, revertTo, mergeDuplicates, recoverCopies,
    keepAllDistinct, getById, refresh,
  }
})
