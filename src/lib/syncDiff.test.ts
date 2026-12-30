import { describe, it, expect } from 'vitest'
import {
  computeMigrainesDiff,
  computeCatalogueDiff,
  buildSyncMessage,
} from './syncDiff'
import type { Migraine, MedocFavori } from '../types/migraine'

function makeMigraine(id: string, date: string, updatedAt = '2024-01-01T00:00:00Z'): Migraine {
  return {
    id,
    date,
    heureDebut: '08:00',
    heureFin: null,
    medocs: [],
    intensite: 5,
    avortee: false,
    symptomes: [],
    zone: null,
    declencheurs: [],
    createdAt: updatedAt,
    updatedAt,
  }
}

describe('computeMigrainesDiff', () => {
  it('détecte les ajouts', () => {
    const before: Migraine[] = []
    const after = [makeMigraine('a', '2024-06-01')]
    const diff = computeMigrainesDiff(before, after)
    expect(diff.added).toHaveLength(1)
    expect(diff.added[0].id).toBe('a')
    expect(diff.modified).toHaveLength(0)
    expect(diff.removed).toHaveLength(0)
  })

  it('détecte les suppressions', () => {
    const before = [makeMigraine('a', '2024-06-01')]
    const after: Migraine[] = []
    const diff = computeMigrainesDiff(before, after)
    expect(diff.removed).toHaveLength(1)
    expect(diff.removed[0].id).toBe('a')
  })

  it('détecte les modifications (updatedAt plus récent)', () => {
    const before = [makeMigraine('a', '2024-06-01', '2024-01-01T00:00:00Z')]
    const after = [{ ...makeMigraine('a', '2024-06-01', '2024-06-01T12:00:00Z'), intensite: 9 }]
    const diff = computeMigrainesDiff(before, after)
    expect(diff.modified).toHaveLength(1)
    expect(diff.modified[0].id).toBe('a')
  })

  it('ne signale pas une crise renvoyée à l’identique (fusion du catalogue faite ailleurs)', () => {
    const before = [makeMigraine('a', '2024-06-01', '2024-01-01T00:00:00Z')]
    const after = [makeMigraine('a', '2024-06-01', '2024-06-01T12:00:00Z')]
    expect(computeMigrainesDiff(before, after).modified).toHaveLength(0)
  })

  it('ignore les enregistrements inchangés', () => {
    const m = makeMigraine('a', '2024-06-01')
    const diff = computeMigrainesDiff([m], [m])
    expect(diff.added).toHaveLength(0)
    expect(diff.modified).toHaveLength(0)
    expect(diff.removed).toHaveLength(0)
  })
})

describe('computeCatalogueDiff', () => {
  it('détecte un médoc ajouté', () => {
    const medoc: MedocFavori = { id: 'm1', nom: 'Doliprane', usageCount: 1 }
    const diff = computeCatalogueDiff([], [medoc], [], [], [], [])
    expect(diff.total).toBe(1)
    expect(diff.items[0]).toContain('Doliprane')
  })

  it('détecte un déclencheur ajouté', () => {
    const diff = computeCatalogueDiff([], [], [], [{ id: 'd1', nom: 'Stress' }], [], [])
    expect(diff.total).toBe(1)
    expect(diff.items[0]).toContain('Stress')
  })

  it('détecte un symptôme ajouté', () => {
    const diff = computeCatalogueDiff([], [], [], [], [], [{ id: 's1', nom: 'Aura' }])
    expect(diff.total).toBe(1)
    expect(diff.items[0]).toContain('Aura')
  })

  it('cumule plusieurs types', () => {
    const medoc: MedocFavori = { id: 'm2', nom: 'Ibuprofène', usageCount: 1 }
    const diff = computeCatalogueDiff([], [medoc], [], [{ id: 'd1', nom: 'Stress' }], [], [{ id: 's1', nom: 'Aura' }])
    expect(diff.total).toBe(3)
  })
})

describe('buildSyncMessage', () => {
  const none = { total: 0, items: [] }

  it('rien de supprimé ni de changé au catalogue → pas de message', () => {
    expect(buildSyncMessage([], none)).toBe('')
  })
  it('une crise supprimée → sa date', () => {
    expect(buildSyncMessage([makeMigraine('a', '2024-06-15')], none)).toBe('Crise du 15/06/2024 supprimée depuis un autre appareil')
  })
  it('un élément du catalogue → son nom', () => {
    expect(buildSyncMessage([], { total: 1, items: ['Stress ajouté'] })).toBe('Stress ajouté')
  })
  it('plusieurs changements → un seul message', () => {
    const two = [makeMigraine('a', '2024-06-15'), makeMigraine('b', '2024-06-16')]
    expect(buildSyncMessage(two, none)).toBe('2 crises supprimées depuis un autre appareil')
    expect(buildSyncMessage([], { total: 3, items: ['A', 'B', 'C'] })).toBe('3 changements dans le catalogue depuis un autre appareil')
    expect(buildSyncMessage(two, { total: 3, items: ['A', 'B', 'C'] })).toBe("5 changements reçus d'un autre appareil")
  })
})
