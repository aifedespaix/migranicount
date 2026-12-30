/** Au-delà de cette part de l'écran, relâcher le doigt change de page. */
const COMMIT_RATIO = 0.3
/** Un geste vif (px/ms) change de page même s'il est court. */
const COMMIT_VELOCITY = 0.35
const LOCK_PX = 10

/** Direction dominante d'un geste, ou null tant qu'il est trop court pour trancher. */
export function gestureAxis(dx: number, dy: number): 'x' | 'y' | null {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (Math.max(ax, ay) < LOCK_PX) return null
  return ax > ay * 1.3 ? 'x' : 'y'
}

/** `offset` : déplacement en part d'écran, `velocity` en px/ms ; tous deux négatifs vers la gauche. */
export function shouldChangePage(offset: number, velocity: number): boolean {
  if (offset === 0) return false
  // Un doigt qui repart en arrière annule le geste.
  if (velocity * offset < 0 && Math.abs(velocity) > COMMIT_VELOCITY) return false
  return Math.abs(offset) > COMMIT_RATIO || Math.abs(velocity) > COMMIT_VELOCITY
}

/** Vrai si un élément entre `target` et `root` peut encore défiler dans le sens du geste. */
export function canScrollHorizontally(target: Element | null, root: Element, dx: number): boolean {
  for (let el = target; el && el !== root; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1) continue
    const overflow = getComputedStyle(el).overflowX
    if (overflow !== 'auto' && overflow !== 'scroll') continue
    const atStart = el.scrollLeft <= 0
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
    if (dx > 0 ? !atStart : !atEnd) return true
  }
  return false
}
