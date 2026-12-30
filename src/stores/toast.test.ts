import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useToastStore } from './toast'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useToastStore', () => {
  it('starts empty', () => {
    const store = useToastStore()
    expect(store.current).toBeNull()
  })

  it('add returns an id and the toast is visible', () => {
    const store = useToastStore()
    const id = store.add({ message: 'OK', type: 'success' })
    expect(typeof id).toBe('string')
    expect(store.current!.message).toBe('OK')
  })

  it('success toast gets default duration 4000ms', () => {
    const store = useToastStore()
    store.add({ message: 'OK', type: 'success' })
    expect(store.current!.duration).toBe(4000)
  })

  it('info toast gets default duration 4000ms', () => {
    const store = useToastStore()
    store.add({ message: 'Info', type: 'info' })
    expect(store.current!.duration).toBe(4000)
  })

  it("une erreur reste jusqu'à ce qu'on la ferme", () => {
    const store = useToastStore()
    store.add({ message: 'Error', type: 'danger' })
    expect(store.current!.duration).toBe(0)
  })

  it('custom duration is respected', () => {
    const store = useToastStore()
    store.add({ message: 'OK', type: 'success', duration: 5000 })
    expect(store.current!.duration).toBe(5000)
  })

  it('remove deletes the toast by id', () => {
    const store = useToastStore()
    const id = store.add({ message: 'OK', type: 'success' })
    store.remove(id)
    expect(store.current).toBeNull()
  })

  it('remove a non-existent id is a no-op', () => {
    const store = useToastStore()
    expect(() => store.remove('unknown-id')).not.toThrow()
  })

  it('laisse au moins 8 s pour une action', () => {
    const store = useToastStore()
    store.add({ message: 'OK', type: 'success', action: { label: 'Annuler', handler: () => {} } })
    expect(store.current!.duration).toBe(8000)
  })

  it("runAction n'exécute l'action qu'une fois", () => {
    const store = useToastStore()
    let calls = 0
    const id = store.add({ message: 'OK', type: 'info', action: { label: 'Annuler', handler: () => calls++ } })
    store.runAction(id)
    store.runAction(id)
    expect(calls).toBe(1)
    expect(store.current).toBeNull()
  })

  it('un nouveau message remplace le précédent', () => {
    const store = useToastStore()
    store.add({ message: 'Un', type: 'success' })
    store.add({ message: 'Deux', type: 'success' })
    expect(store.current!.message).toBe('Deux')
    store.remove(store.current!.id)
    expect(store.current).toBeNull()
  })

  it("un message de synchronisation attend son tour, sans retirer l'action affichée", () => {
    const store = useToastStore()
    const id = store.add({ message: 'Crise supprimée', type: 'removed', action: { label: 'Annuler', handler: () => {} } })
    store.add({ message: 'Stress ajouté', type: 'info', background: true })
    expect(store.current!.message).toBe('Crise supprimée')
    store.remove(id)
    expect(store.current!.message).toBe('Stress ajouté')
  })
})
