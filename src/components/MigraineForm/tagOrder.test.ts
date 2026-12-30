import { describe, it, expect } from 'vitest'
import { byUsage, matchTags } from './tagOrder'
import type { Migraine } from '../../types/migraine'

const tags = [
  { id: 'a', nom: 'Stress' },
  { id: 'b', nom: 'Règles' },
  { id: 'c', nom: 'Écrans' },
]

describe('byUsage', () => {
  it('place les plus utilisés d’abord et garde l’ordre du catalogue à égalité', () => {
    const migraines = [{ declencheurs: [tags[2]] }, { declencheurs: [tags[2], tags[1]] }, {}] as Migraine[]
    expect(byUsage(tags, migraines, 'declencheurs').map((t) => t.id)).toEqual(['c', 'b', 'a'])
    expect(byUsage(tags, [], 'declencheurs')).toEqual(tags)
  })
})

describe('matchTags', () => {
  it('ignore accents et casse, et reconnaît un nom déjà pris', () => {
    expect(matchTags('regl', tags)).toEqual({ matches: [tags[1]], exact: undefined })
    expect(matchTags(' ecrans ', tags).exact).toBe(tags[2])
    expect(matchTags('', tags).matches).toEqual(tags)
  })
})
