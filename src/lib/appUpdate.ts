import { reactive } from 'vue'

export type UpdatePhase = 'unknown' | 'checking' | 'current' | 'available' | 'updating' | 'failed' | 'offline'

/** Date du build en cours d'exécution : c'est la version de l'appli. */
export const APP_VERSION: string = __APP_VERSION__

export const appUpdate = reactive({
  phase: 'unknown' as UpdatePhase,
  /** « Plus tard » : le bandeau se tait un moment, Réglages propose toujours la mise à jour. */
  snoozed: false,
})

const CHECK_INTERVAL_MS = 60 * 60 * 1000
const INSTALL_TIMEOUT_MS = 20_000
const SNOOZE_MS = 24 * 60 * 60 * 1000
/** Version quittée par une mise à jour, le temps du rechargement. */
const UPDATING_FROM_KEY = 'migracount:updatingFrom'
let snoozedUntil = 0
let checkedAt = 0
/** Le nouveau service worker est déjà en place : il ne manque que le rechargement. */
let installed = false

/**
 * La version fait partie de l'adresse : un cache placé devant le serveur (CDN, proxy) peut garder un
 * ancien /sw.js pendant des heures, et l'appli installée restait alors bloquée sur l'ancienne version.
 */
function registerServiceWorker(version: string): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(version)}`, {
    scope: '/',
    updateViaCache: 'none',
  })
}

/** Version en ligne, lue sans passer par un cache. */
async function fetchOnlineVersion(): Promise<string> {
  const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`version.json: ${res.status}`)
  return ((await res.json()) as { version: string }).version
}

/**
 * Compare la version ouverte à celle en ligne. Une PWA reprise depuis l'arrière-plan ne se recharge
 * pas, donc le navigateur ne cherche pas de mise à jour seul.
 */
export async function checkForUpdate(): Promise<void> {
  if (appUpdate.phase === 'updating') return
  const known = appUpdate.phase === 'available' || appUpdate.phase === 'failed'
  if (Date.now() >= snoozedUntil) appUpdate.snoozed = false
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
  appUpdate.snoozed = false
  sessionStorage.setItem(UPDATING_FROM_KEY, APP_VERSION)
  if (installed || !('serviceWorker' in navigator)) {
    window.location.reload()
    return
  }
  try {
    // Le nouveau service worker prend la main dès qu'il est prêt (voir watchForUpdates).
    await registerServiceWorker(await fetchOnlineVersion())
    setTimeout(() => window.location.reload(), INSTALL_TIMEOUT_MS)
  } catch (err) {
    console.error('Mise à jour impossible', err)
    sessionStorage.removeItem(UPDATING_FROM_KEY)
    appUpdate.phase = 'failed'
  }
}

export function snoozeUpdate(): void {
  snoozedUntil = Date.now() + SNOOZE_MS
  appUpdate.snoozed = true
}

/** Après le rechargement : vrai si la mise à jour demandée a bien eu lieu. */
function finishUpdate(): boolean {
  const from = sessionStorage.getItem(UPDATING_FROM_KEY)
  sessionStorage.removeItem(UPDATING_FROM_KEY)
  if (from === APP_VERSION) appUpdate.phase = 'failed'
  return from !== null && from !== APP_VERSION
}

export function watchForUpdates(onUpdated: () => void): void {
  if (finishUpdate()) onUpdated()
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
    registerServiceWorker(APP_VERSION).catch((err) => console.error('Service worker indisponible', err))
    checkIfDue()
    document.addEventListener('visibilitychange', checkIfDue)
    setInterval(checkIfDue, CHECK_INTERVAL_MS)
  }
}
