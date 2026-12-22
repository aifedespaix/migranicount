import { defineStore } from 'pinia'
import { ref } from 'vue'
import { listMigraines, saveMigraine, deleteMigraine, getMigraine, recordTombstone, restoreMigraine } from '../storage/migraineRepository'
import { pb } from '../lib/pocketbase'
import { enqueue } from '../lib/syncOutbox'
import type { Migraine } from '../types/migraine'
import type { DuplicateGroup } from '../utils/duplicates'

type MigraineInput = Omit<Migraine, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

export const useMigrainesStore = defineStore('migraines', () => {
  const migraines = ref<Migraine[]>(listMigraines())

  function save(input: MigraineInput): Migraine {
    const result = saveMigraine(input)
    migraines.value = listMigraines()
    if (pb.authStore.isValid) enqueue({ type: 'migraine-upsert', migraine: result })
    return result
  }

  function remove(id: string): void {
    deleteMigraine(id)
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
    save({ ...m, notes: m.notes ?? '', intensiteParDefaut: m.intensiteParDefaut })
  }

  /** Remplace chaque groupe de copies par sa version fusionnée. Renvoie la fonction d'annulation. */
  function mergeDuplicates(groups: DuplicateGroup[]): () => void {
    for (const { merged, originals } of groups) {
      save(merged)
      for (const m of originals) if (m.id !== merged.id) remove(m.id)
    }
    return () => {
      for (const { merged, originals } of groups) {
        for (const m of originals) {
          if (m.id === merged.id) revertTo(m)
          else restore(m)
        }
      }
    }
  }

  function getById(id: string): Migraine | undefined {
    return getMigraine(id)
  }

  function refresh(): void {
    migraines.value = listMigraines()
  }

  return { migraines, save, remove, restore, revertTo, mergeDuplicates, getById, refresh }
})
