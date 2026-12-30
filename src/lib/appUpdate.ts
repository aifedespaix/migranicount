import { reactive } from 'vue'
import { hasOpenOverlay } from '../composables/useOverlay'

export type UpdatePhase = 'unknown' | 'checking' | 'current' | 'updating' | 'offline'

/** Date du build en cours d'exécution : c'est la version de l'appli. */
export const APP_VERSION: string = __APP_VERSION__

export const appUpdate = reactive({ phase: 'unknown' as UpdatePhase })

const CHECK_INTERVAL_MS = 60 * 60 * 1000
const RETRY_RELOAD_MS = 1000
let checkedAt = 0

/** Version en ligne, lue sans passer par le cache. */
async function fetchOnlineVersion(): Promise<string> {
  const res = await fetch('/version.json', { cache: 'no-store' })
  if (!res.ok) throw new Error(`version.json: ${res.status}`)
  return ((await res.json()) as { version: string }).version
}

/**
 * Compare la version ouverte à celle en ligne et installe la nouvelle si besoin. Une PWA reprise
 * depuis l'arrière-plan ne se recharge pas, donc le navigateur ne cherche pas de mise à jour seul.
 * Seuls les fichiers de l'appli sont remplacés : les migraines (localStorage) n'y sont pas.
 */
export async function checkForUpdate(): Promise<void> {
  checkedAt = Date.now()
  appUpdate.phase = 'checking'
  try {
    if ((await fetchOnlineVersion()) === APP_VERSION) {
      appUpdate.phase = 'current'
      return
    }
    appUpdate.phase = 'updating'
    const registration = await navigator.serviceWorker?.getRegistration()
    // Le nouveau service worker prend la main, ce qui recharge la page (voir watchForUpdates).
    await registration?.update()
  } catch (err) {
    console.error('Vérification de mise à jour impossible', err)
    checkedAt = 0
    appUpdate.phase = 'offline'
  }
}

/** Recharge dès que possible, sans jamais couper une saisie ou un dialogue ouvert. */
function reloadWhenIdle(): void {
  if (hasOpenOverlay()) setTimeout(reloadWhenIdle, RETRY_RELOAD_MS)
  else window.location.reload()
}

export function watchForUpdates(): void {
  if (!('serviceWorker' in navigator)) return
  const hadController = Boolean(navigator.serviceWorker.controller)
  let refreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return
    refreshing = true
    reloadWhenIdle()
  })

  const checkIfDue = () => {
    if (document.visibilityState === 'visible' && Date.now() - checkedAt > CHECK_INTERVAL_MS) void checkForUpdate()
  }
  if (import.meta.env.PROD) {
    checkIfDue()
    document.addEventListener('visibilitychange', checkIfDue)
    setInterval(checkIfDue, CHECK_INTERVAL_MS)
  }
}
