import { defineStore } from 'pinia'
import { ref } from 'vue'
import { newId } from '../utils/uuid'

/** `removed` : suppression réussie. `danger` : une vraie erreur, et rien d'autre. */
export type ToastType = 'success' | 'removed' | 'info' | 'danger'

export interface Toast {
  id: string
  message: string
  type: ToastType
  duration: number   // 0 = reste jusqu'à ce qu'on le ferme
  action?: { label: string; handler: () => void }
  /** Contexte dans lequel l'action a un sens (ex. la saisie ouverte). */
  group?: string
}

const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 4000,
  removed: 4000,
  info: 4000,
  danger: 0,
}

/** Temps laissé pour lire le message et appuyer sur son action. */
const MIN_ACTION_DURATION = 8000

/** Un seul message à la fois : le nouveau remplace le précédent. */
export const useToastStore = defineStore('toast', () => {
  const current = ref<Toast | null>(null)
  const waiting = ref<Toast | null>(null)

  function add(opts: {
    message: string
    type: ToastType
    duration?: number
    action?: { label: string; handler: () => void }
    group?: string
    /** Sans geste de l'utilisateur : attend la fin du message affiché, pour ne pas lui retirer son « Annuler ». */
    background?: boolean
  }): string {
    const id = newId()
    const base = DEFAULT_DURATION[opts.type]
    const fallback = opts.action && base > 0 ? Math.max(base, MIN_ACTION_DURATION) : base
    const { message, type, action, group } = opts
    const toast: Toast = { id, message, type, duration: opts.duration ?? fallback, action, group }
    if (opts.background && current.value) waiting.value = toast
    else current.value = toast
    return id
  }

  function next(): void {
    current.value = waiting.value
    waiting.value = null
  }

  function remove(id: string): void {
    if (waiting.value?.id === id) waiting.value = null
    if (current.value?.id === id) next()
  }

  function removeGroup(group: string): void {
    if (waiting.value?.group === group) waiting.value = null
    if (current.value?.group === group) next()
  }

  /** Retire le message avant d'exécuter son action : un double appui ne la lance qu'une fois. */
  function runAction(id: string): void {
    const action = current.value?.id === id ? current.value.action : undefined
    remove(id)
    action?.handler()
  }

  return { current, waiting, add, remove, removeGroup, runAction }
})
