import { defineStore } from 'pinia'
import { ref } from 'vue'
import { newId } from '../utils/uuid'

export type ToastType = 'success' | 'danger' | 'info' | 'pending'

export interface Toast {
  id: string
  message: string
  type: ToastType
  duration: number   // 0 = persistent
  action?: { label: string; handler: () => void }
  /** Contexte dans lequel l'action a un sens (ex. la saisie ouverte). */
  group?: string
}

const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 3500,
  info: 4000,
  danger: 8000,
  pending: 0,
}

/** Temps laissé pour lire le message et appuyer sur son action. */
const MIN_ACTION_DURATION = 8000

export const useToastStore = defineStore('toast', () => {
  const toasts = ref<Toast[]>([])

  function add(opts: {
    message: string
    type: ToastType
    duration?: number
    persistent?: boolean
    action?: { label: string; handler: () => void }
    group?: string
  }): string {
    const id = newId()
    const base = DEFAULT_DURATION[opts.type]
    const fallback = opts.action && base > 0 ? Math.max(base, MIN_ACTION_DURATION) : base
    const duration = opts.persistent ? 0 : (opts.duration ?? fallback)
    toasts.value.push({ id, message: opts.message, type: opts.type, duration, action: opts.action, group: opts.group })
    return id
  }

  function remove(id: string): void {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function removeGroup(group: string): void {
    toasts.value = toasts.value.filter((t) => t.group !== group)
  }

  /** Retire le message avant d'exécuter son action : un double appui ne la lance qu'une fois. */
  function runAction(id: string): void {
    const action = toasts.value.find((t) => t.id === id)?.action
    remove(id)
    action?.handler()
  }

  return { toasts, add, remove, removeGroup, runAction }
})
