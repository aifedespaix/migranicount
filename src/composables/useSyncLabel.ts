import { computed } from 'vue'
import { useAuthStore } from '../stores/auth'
import { syncStatus } from '../lib/syncStatus'

export type SyncTone = 'ok' | 'pending' | 'warning'

function formatMoment(iso: string): string {
  const d = new Date(iso)
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay ? `aujourd'hui à ${heure}` : `le ${d.toLocaleDateString('fr-FR')} à ${heure}`
}

/** Traduit l'état réel de la synchronisation en texte affichable. */
export function useSyncLabel() {
  const tone = computed<SyncTone>(() => {
    if (syncStatus.sessionExpired) return 'warning'
    if (syncStatus.phase === 'synced') return 'ok'
    if (syncStatus.phase === 'error' || syncStatus.phase === 'offline') return 'warning'
    return 'pending'
  })

  const label = computed(() => {
    if (syncStatus.sessionExpired) return 'Session expirée, reconnexion nécessaire'
    switch (syncStatus.phase) {
      case 'synced': return 'Synchronisé'
      case 'offline': return 'Serveur injoignable, envoi dès le retour de la connexion'
      case 'error': return 'Synchronisation incomplète, nouvel essai automatique'
      case 'syncing': return 'Synchronisation en cours…'
      default: return 'En attente de synchronisation'
    }
  })

  const lastSync = computed(() =>
    syncStatus.lastSyncedAt ? formatMoment(syncStatus.lastSyncedAt) : 'jamais sur cet appareil',
  )

  return { tone, label, lastSync }
}

/** Pastille du menu Profil : un compte est connecté, mais ses données ne partent pas. */
export function useSyncAlert() {
  const authStore = useAuthStore()
  const { tone } = useSyncLabel()
  return computed(() => authStore.isLoggedIn && tone.value === 'warning')
}
