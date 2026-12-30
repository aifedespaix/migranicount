import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUnseenStore } from './unseen'

beforeEach(() => setActivePinia(createPinia()))

describe('useUnseenStore', () => {
  it('garde le compte après un rechargement', () => {
    useUnseenStore().add(['a', 'b'], 'added')
    setActivePinia(createPinia())
    expect(useUnseenStore().count).toBe(2)
  })

  it('une crise jamais vue puis modifiée compte une fois et reste nouvelle', () => {
    const s = useUnseenStore()
    s.add(['a'], 'added')
    s.add(['a'], 'modified')
    expect(s.unseen).toEqual({ a: 'added' })
  })

  it('une crise vue ne compte plus, mais reste signalée jusqu\'à la sortie de la liste', () => {
    const s = useUnseenStore()
    s.add(['a'], 'added')
    s.markSeen('a')
    expect(s.count).toBe(0)
    expect(s.kindOf('a')).toBe('added')
    s.clearHighlights()
    expect(s.kindOf('a')).toBeUndefined()
  })

  it('oublie une crise supprimée ou modifiée ici', () => {
    const s = useUnseenStore()
    s.add(['a', 'b'], 'modified')
    s.forget('a')
    expect(s.unseen).toEqual({ b: 'modified' })
  })
})
