import { nextTick, onMounted, onUnmounted, type Ref } from 'vue'

/**
 * Pile des fenêtres ouvertes (modales, dialogues, calendriers).
 * Échap et le bouton Retour du navigateur / d'Android ferment celle du dessus, une à la fois.
 *
 * Une seule entrée d'historique « sentinelle » est posée tant qu'au moins une fenêtre est
 * ouverte. Elle est retirée quand la dernière se ferme, pour ne pas laisser de Retour à vide.
 */
interface Overlay {
  close: () => void
  root?: Ref<HTMLElement | null>
}

const stack: Overlay[] = []
let armed = false
let unwinding = false
let listening = false
let unwound: (() => void)[] = []

async function syncHistory(): Promise<void> {
  // Attend la fin du rendu : une fenêtre qui en remplace une autre ne touche pas à l'historique.
  await nextTick()
  if (unwinding) return
  if (stack.length > 0 && !armed) {
    history.pushState({ ...history.state, overlay: true }, '')
    armed = true
  } else if (stack.length === 0 && armed) {
    armed = false
    if (history.state?.overlay) {
      unwinding = true
      history.back()
    }
  }
}

function onPopState(): void {
  if (unwinding) {
    unwinding = false
    unwound.splice(0).forEach((done) => done())
    void syncHistory()
    return
  }
  if (!armed) return
  armed = false
  stack[stack.length - 1]?.close()
  // La fenêtre peut refuser de se fermer (saisie à confirmer) : la sentinelle est alors reposée.
  void syncHistory()
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select, [tabindex="0"]'

function trapTab(e: KeyboardEvent, root: HTMLElement): void {
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden',
  )
  if (items.length === 0) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === root)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  } else if (!root.contains(active)) {
    e.preventDefault()
    first.focus()
  }
}

function onKeydown(e: KeyboardEvent): void {
  const top = stack[stack.length - 1]
  if (!top) return
  if (e.key === 'Escape') {
    e.preventDefault()
    top.close()
  } else if (e.key === 'Tab' && top.root?.value) {
    trapTab(e, top.root.value)
  }
}

/** À attendre avant `router.push` depuis une fenêtre qui se ferme : elle retire encore son entrée
 *  d'historique, et le routeur abandonnerait la navigation pour suivre ce retour en arrière. */
export async function overlaysSettled(): Promise<void> {
  // Un tour pour démonter la fenêtre, un autre pour que `syncHistory` réagisse.
  await nextTick()
  await nextTick()
  if (unwinding) await new Promise<void>((done) => unwound.push(done))
}

/** Une fenêtre est ouverte : les gestes de la page derrière elle sont suspendus. */
export function hasOpenOverlay(): boolean {
  return stack.length > 0
}

/** Une page de tâche (saisie, doublons) est affichée ; la classe est posée par App.vue. */
export function onTaskPage(): boolean {
  return document.documentElement.classList.contains('on-task')
}

/** Ajoute une fenêtre à la pile ; renvoie la fonction qui l'en retire. */
export function pushOverlay(close: () => void, root?: Ref<HTMLElement | null>): () => void {
  if (!listening) {
    window.addEventListener('popstate', onPopState)
    document.addEventListener('keydown', onKeydown)
    listening = true
  }
  const entry: Overlay = { close, root }
  stack.push(entry)
  void syncHistory()
  return () => {
    const i = stack.indexOf(entry)
    if (i < 0) return
    stack.splice(i, 1)
    void syncHistory()
  }
}

/** Pour un composant qui est une fenêtre tant qu'il est monté. Le focus y entre, puis revient à son origine. */
export function useOverlay(close: () => void, root?: Ref<HTMLElement | null>): void {
  let remove: (() => void) | null = null
  let origin: HTMLElement | null = null

  onMounted(() => {
    origin = document.activeElement as HTMLElement | null
    remove = pushOverlay(close, root)
    const el = root?.value
    if (el && !el.contains(document.activeElement)) {
      el.tabIndex = -1
      el.style.outline = 'none'
      el.focus({ preventScroll: true })
    }
  })

  onUnmounted(() => {
    remove?.()
    if (origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true })
  })
}
