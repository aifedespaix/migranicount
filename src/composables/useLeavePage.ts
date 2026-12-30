import { onUnmounted } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { overlaysSettled } from './useOverlay'
import type { TabName } from '../navigation'

/** Quitte une page ouverte par-dessus le menu : retour d'où l'on vient, ou `fallback` si elle a été
 *  ouverte directement. Sans effet si une autre navigation est déjà en route. */
export function useLeavePage(fallback: TabName): () => Promise<void> {
  const router = useRouter()
  let leaving = false
  let sent = false
  onBeforeRouteLeave(() => { leaving = true })
  // Fermer une fenêtre retire une entrée d'historique : le routeur y voit une navigation vers la même page.
  onBeforeRouteUpdate((to, from) => { if (to.fullPath !== from.fullPath) leaving = true })
  // Toujours sur la page (seule son adresse a changé, ou le départ a été refusé) : on pourra repartir.
  onUnmounted(router.afterEach((to, from, failure) => {
    if (failure || (to.name === from.name && (sent || to.fullPath !== from.fullPath))) leaving = sent = false
  }))

  return async () => {
    if (leaving) return
    leaving = true
    await overlaysSettled()
    sent = true
    if (history.state?.back) router.back()
    else void router.replace({ name: fallback })
  }
}
