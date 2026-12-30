import { reactive } from 'vue'
import { getJSON, setJSON } from '../storage/storage'

export type SyncPhase = 'idle' | 'syncing' | 'synced' | 'offline' | 'error'

const LAST_SYNC_KEY = 'lastSyncedAt'

/** État réel de la synchronisation, affiché tel quel : « connecté » ne veut pas dire « synchronisé ». */
export const syncStatus = reactive({
  phase: 'idle' as SyncPhase,
  /** Un compte est mémorisé mais le serveur n'accepte plus sa session : rien ne part. */
  sessionExpired: false,
  lastSyncedAt: getJSON<string | null>(LAST_SYNC_KEY, null),
  /** Nombre de crises comptées sur le serveur à la dernière synchronisation. */
  remoteCount: null as number | null,
})

export function markSynced(remoteCount: number): void {
  syncStatus.phase = 'synced'
  syncStatus.remoteCount = remoteCount
  syncStatus.lastSyncedAt = new Date().toISOString()
  setJSON(LAST_SYNC_KEY, syncStatus.lastSyncedAt)
}

export function resetSyncStatus(): void {
  syncStatus.phase = 'idle'
  syncStatus.sessionExpired = false
  syncStatus.lastSyncedAt = null
  syncStatus.remoteCount = null
  setJSON(LAST_SYNC_KEY, null)
}
