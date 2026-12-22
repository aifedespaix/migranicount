import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { findDuplicates } from './duplicates'
import { useMigrainesStore } from '../stores/migraines'
import type { Migraine } from '../types/migraine'

function crise(id: string, o: Partial<Migraine> = {}): Migraine {
  return {
    id, date: '2026-12-21', heureDebut: '08:30', heureFin: null, medocs: [], intensite: 5, avortee: false,
    symptomes: [], zone: null, declencheurs: [], notes: '', createdAt: '2026-12-21T08:30:00Z',
    updatedAt: `2026-12-21T08:3${id}:00Z`, ...o,
  }
}
const prise = { id: 'p', medocId: null, nom: 'Sumatriptan', heure: '09:00' }

describe('findDuplicates', () => {
  it('ignore les crises distinctes', () => {
    const r = findDuplicates([crise('1'), crise('2', { heureDebut: '08:31' })])
    expect(r).toEqual({ mergeable: [], conflicting: [] })
  })

  it('réunit ce que contient chaque copie, même absent de la plus récente', () => {
    const r = findDuplicates([
      crise('1', { medocs: [prise], notes: 'réunion', zone: 'gauche', intensite: 7 }),
      crise('2', { heureFin: '14:00', symptomes: [{ id: 's', nom: 'Nausée' }] }),
    ])
    expect(r.mergeable).toHaveLength(1)
    expect(r.mergeable[0].merged).toMatchObject({
      id: '2', heureFin: '14:00', medocs: [prise], notes: 'réunion', zone: 'gauche', intensite: 7,
      symptomes: [{ id: 's', nom: 'Nausée' }],
    })
  })

  it.each([
    [{ notes: 'a' }, { notes: 'b' }],
    [{ zone: 'gauche' }, { zone: 'droite' }],
    [{ heureFin: '10:00' }, { heureFin: '11:00' }],
    [{ intensite: 3 }, { intensite: 8 }],
  ] as Partial<Migraine>[][])('laisse au choix des copies contradictoires', (a, b) => {
    const r = findDuplicates([crise('1', a), crise('2', b)])
    expect(r.mergeable).toEqual([])
    expect(r.conflicting).toHaveLength(1)
  })
})

describe('mergeDuplicates', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('« Annuler » restaure toutes les copies', () => {
    const copies = [crise('1', { medocs: [prise] }), crise('2', { heureFin: '14:00' }), crise('3')]
    localStorage.setItem('migracount:migraines', JSON.stringify(copies))
    const store = useMigrainesStore()
    const undo = store.mergeDuplicates(findDuplicates(store.migraines).mergeable)
    expect(store.migraines).toHaveLength(1)
    undo()
    const strip = (l: Migraine[]) =>
      JSON.parse(JSON.stringify(l.map((m) => ({ ...m, updatedAt: '' })))).sort((a: Migraine, b: Migraine) => (a.id < b.id ? -1 : 1))
    expect(strip(store.migraines)).toEqual(strip(copies))
  })
})
