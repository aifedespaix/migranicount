import { pb } from './pocketbase'
import { errorStatus } from './pbErrors'
import { syncStatus } from './syncStatus'

const REFRESH_INTERVAL_MS = 12 * 60 * 60 * 1000
let refreshedAt = 0

/**
 * Vérifie la session et la prolonge. Sans ce renouvellement, elle expire quelques jours après la
 * connexion et plus rien n'est envoyé. Le compte reste mémorisé après expiration, pour pouvoir
 * proposer de se reconnecter. Lève l'erreur d'origine si le serveur est injoignable.
 */
export async function ensureSession(): Promise<boolean> {
  if (!pb.authStore.record) return false
  if (pb.authStore.isValid && Date.now() - refreshedAt > REFRESH_INTERVAL_MS) {
    try {
      await pb.collection('users').authRefresh()
      refreshedAt = Date.now()
    } catch (err) {
      if (![401, 403, 404].includes(errorStatus(err))) throw err
      pb.authStore.save('', pb.authStore.record)
    }
  }
  syncStatus.sessionExpired = !pb.authStore.isValid
  return pb.authStore.isValid
}

/** À appeler après une connexion ou une déconnexion. */
export function resetSession(): void {
  refreshedAt = 0
}
