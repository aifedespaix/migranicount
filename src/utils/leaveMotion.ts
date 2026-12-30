/**
 * Fait partir une fenêtre déjà démontée. Un parent la retire d'un simple `v-if`, et `<Transition>` ne joue
 * pas la sortie quand elle est démontée avec son contenu : on remet donc l'élément, inerte, le temps du départ.
 * À appeler depuis `onUnmounted`.
 */
export function playLeave(backdrop: HTMLElement, panel: HTMLElement, transform: string, ms: number): void {
  if (
    typeof panel.animate !== 'function' ||
    document.documentElement.dataset.theme === 'migraine' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) return
  backdrop.inert = true
  backdrop.style.pointerEvents = 'none'
  document.body.appendChild(backdrop)
  const options: KeyframeAnimationOptions = { duration: ms, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)', fill: 'forwards' }
  backdrop.animate({ backgroundColor: 'transparent' }, options)
  void panel.animate({ transform }, options).finished.finally(() => backdrop.remove())
}
