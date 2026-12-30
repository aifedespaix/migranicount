import { describe, expect, it } from 'vitest'
import { decodeMerges, encodeMerge, mergeResolver } from './catalogMerges'

const t = (from: string, to: string, deletedAt: string) => ({
  entityType: 'fusion-medoc' as const, entityId: encodeMerge(from, to, `Nom > ${to} "é"`), deletedAt,
})
const resolver = (...list: ReturnType<typeof t>[]) => mergeResolver(decodeMerges(list))

describe('mergeResolver', () => {
  it('suit les fusions successives et garde le nom', () => {
    const r = resolver(t('a', 'b', '1'), t('b', 'c', '2'))
    expect(r('medoc', 'a')).toEqual({ id: 'c', nom: 'Nom > c "é"' })
    expect(r('medoc', 'c')).toBeNull()
    expect(r('symptome', 'a')).toBeNull()
  })

  it('fusions croisées sur deux appareils : tous arrivent au même élément', () => {
    const r = resolver(t('a', 'b', '1'), t('b', 'a', '2'), t('x', 'a', '3'))
    expect(new Set(['a', 'b', 'x'].map((id) => r('medoc', id)!.id)).size).toBe(1)
  })
})
