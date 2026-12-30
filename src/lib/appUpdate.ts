import { reactive } from 'vue'

export type UpdatePhase = 'unknown' | 'checking' | 'current' | 'available' | 'updating' | 'offline'

/** Date du build en cours d'exécution : c'est la version de l'appli. */
export const APP_VERSION: string = __APP_VERSION__

export const appUpdate = reactive({ phase: 'unknown' as UpdatePhase })

const CHECK_INTERVAL_MS = 60 * 60 * 1000
const INSTALL_TIMEOUT_MS = 20_000
let checkedAt = 0
/** Le nouveau service worker est déjà en place : il ne manque que le rechargement. */
let installed = false

/** Version en ligne, lue sans passer par le cache. */
async function fetchOnlineVersion(): Promise<string> {
  const res = await fetch('/version.json', { cache: 'no-store' })
  if (!res.ok) throw new Error(`version.json: ${res.status}`)
  return ((await res.json()) as { version: string }).version
}

/**
 * Compare la version ouverte à celle en ligne. Une PWA reprise depuis l'arrière-plan ne se recharge
 * pas, donc le navigateur ne cherche pas de mise à jour seul.
 */
export async function checkForUpdate(): Promise<void> {
  if (appUpdate.phase === 'updating') return
  const known = appUpdate.phase === 'available'
  checkedAt = Date.now()
  if (!known) appUpdate.phase = 'checking'
  try {
    appUpdate.phase = (await fetchOnlineVersion()) === APP_VERSION ? 'current' : 'available'
  } catch (err) {
    console.error('Vérification de mise à jour impossible', err)
    checkedAt = 0
    if (!known) appUpdate.phase = 'offline'
  }
}

/**
 * Installe la nouvelle version, à la demande de l'utilisateur, puis recharge. Seuls les fichiers de
 * l'appli sont remplacés : les migraines (localStorage) n'y sont pas.
 */
export async function installUpdate(): Promise<void> {
  appUpdate.phase = 'updating'
  const registration = await navigator.serviceWorker?.getRegistration()
  if (installed || !registration) {
    window.location.reload()
    return
  }
  try {
    // Le nouveau service worker prend la main dès qu'il est prêt (voir watchForUpdates).
    await registration.update()
    setTimeout(() => window.location.reload(), INSTALL_TIMEOUT_MS)
  } catch (err) {
    console.error('Mise à jour impossible', err)
    appUpdate.phase = 'available'
  }
}

export function watchForUpdates(): void {
  if (!('serviceWorker' in navigator)) return
  const hadController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return
    installed = true
    if (appUpdate.phase === 'updating') window.location.reload()
    else void checkForUpdate()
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
