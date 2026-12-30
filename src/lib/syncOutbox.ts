import { pb } from './pocketbase'
import {
  pushMigraine,
  deleteMigraineAndTombstoneAtomic,
  pushMedocFavori,
  deleteMedocAndTombstoneAtomic,
  pushTombstone,
  deleteTombstoneRemote,
  patchPreferences,
} from './pbSync'
import { errorStatus } from './pbErrors'
import { syncStatus } from './syncStatus'
import { getJSON, setJSON } from '../storage/storage'
import type { Migraine, MedocFavori } from '../types/migraine'
import type { Tombstone, TombstoneEntityType } from '../types/sync'

export type OutboxOp =
  | { type: 'migraine-upsert'; migraine: Migraine }
  | { type: 'migraine-delete'; id: string; tombstone: Tombstone }
  | { type: 'medoc-upsert'; medoc: MedocFavori }
  | { type: 'medoc-delete'; id: string; tombstone: Tombstone }
  | { type: 'tombstone-push'; tombstone: Tombstone }
  | { type: 'tombstone-clear'; entityType: TombstoneEntityType; entityId: string }
  | { type: 'preferences-patch'; patch: Record<string, unknown> }

const OUTBOX_KEY = 'syncOutbox'
let processing = false

function getQueue(): OutboxOp[] {
  return getJSON<OutboxOp[]>(OUTBOX_KEY, [])
}

function setQueue(queue: OutboxOp[]): void {
  setJSON(OUTBOX_KEY, queue)
}

export function listOutbox(): OutboxOp[] {
  return getQueue()
}

/** Ajoute une opération à la file et déclenche son traitement (no-op si hors-ligne, elle attendra). */
export function enqueue(op: OutboxOp): void {
  setQueue([...getQueue(), op])
  void processOutbox()
}

/**
 * Traite la file dans l'ordre. Une opération n'en sort qu'une fois confirmée par le serveur. En cas
 * d'échec passager (réseau, session), on s'arrête pour préserver l'ordre et retenter plus tard.
 * Une opération que le serveur juge invalide sort de la file, sinon elle bloquerait toutes les
 * suivantes : la donnée reste sur l'appareil, et la fusion complète la renvoie et signale l'échec.
 */
export async function processOutbox(): Promise<void> {
  if (processing || !pb.authStore.isValid) return
  processing = true
  try {
    for (let queue = getQueue(); queue.length > 0; queue = getQueue()) {
      try {
        await applyOp(queue[0])
      } catch (err) {
        if (![400, 404].includes(errorStatus(err))) {
          syncStatus.phase = errorStatus(err) === 0 ? 'offline' : 'error'
          break
        }
        console.error('Sync: opération refusée par le serveur', queue[0].type, err)
        syncStatus.phase = 'error'
      }
      // Relire la file : une saisie a pu s'y ajouter pendant l'envoi.
      setQueue(getQueue().slice(1))
    }
  } finally {
    processing = false
  }
}

async function applyOp(op: OutboxOp): Promise<void> {
  switch (op.type) {
    case 'migraine-upsert':
      return pushMigraine(op.migraine)
    case 'migraine-delete':
      return deleteMigraineAndTombstoneAtomic(op.id, op.tombstone)
    case 'medoc-upsert':
      return pushMedocFavori(op.medoc)
    case 'medoc-delete':
      return deleteMedocAndTombstoneAtomic(op.id, op.tombstone)
    case 'tombstone-push':
      return pushTombstone(op.tombstone)
    case 'tombstone-clear':
      return deleteTombstoneRemote(op.entityType, op.entityId)
    case 'preferences-patch':
      return patchPreferences(op.patch)
  }
}
