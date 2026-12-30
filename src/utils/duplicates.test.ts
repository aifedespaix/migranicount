import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { additions, completeFrom, copyVersions, findDuplicates, mergeCopies } from './duplicates'
import { useMigrainesStore } from '../stores/migraines'
import { listTombstones } from '../storage/migraineRepository'
import type { Migraine } from '../types/migraine'

function crise(id: string, o: Partial<Migraine> = {}): Migraine {
  return {
    id, date: '2026-12-21', heureDebut: '08:30', heureFin: null, medocs: [], intensite: 5, avortee: false,
    symptomes: [], zone: null, declencheurs: [], notes: '', createdAt: '2026-12-21T08:30:00Z',
    updatedAt: `2026-12-21T08:3${id}:00Z`, ...o,
  }
}
const prise = { id: 'p', medocId: null, nom: 'Sumatriptan', heure: '09:00' }

const groupIds = (l: Migraine[], pairs?: string[]) => findDuplicates(l, pairs).map((g) => g.map((m) => m.id).sort())

describe('findDuplicates', () => {
  it('ignore les crises distinctes', () => {
    expect(groupIds([crise('1'), crise('2', { heureDebut: '09:30' }), crise('3', { date: '2026-12-22' })])).toEqual([])
  })

  it('réunit les débuts proches, même de part et d’autre de minuit', () => {
    expect(groupIds([
      crise('1', { heureDebut: '23:50' }), crise('2', { date: '2026-12-22', heureDebut: '00:10' }),
    ])).toEqual([['1', '2']])
  })

  it('reconnaît une copie dont le début a été corrigé, à la prise qu’elles partagent', () => {
    expect(groupIds([crise('1', { medocs: [prise] }), crise('2', { heureDebut: '05:00', medocs: [prise] })])).toEqual([['1', '2']])
  })

  it('ne signale plus les crises déclarées différentes', () => {
    expect(groupIds([crise('1'), crise('2')], ['1|2'])).toEqual([])
    expect(groupIds([crise('1'), crise('2'), crise('3')], ['1|2'])).toEqual([['1', '2', '3']])
  })
})

describe('mergeCopies', () => {
  it('réunit ce que contient chaque copie, même absent de la plus récente', () => {
    expect(mergeCopies([
      crise('1', { medocs: [prise], notes: 'réunion', zone: 'gauche', intensite: 7 }),
      crise('2', { heureFin: '14:00', symptomes: [{ id: 's', nom: 'Nausée' }] }),
    ])).toMatchObject({
      id: '2', heureFin: '14:00', medocs: [prise], notes: 'réunion', zone: 'gauche', intensite: 7,
      symptomes: [{ id: 's', nom: 'Nausée' }],
    })
  })

  it.each([
    [{ notes: 'a' }, { notes: 'b' }],
    [{ zone: 'gauche' }, { zone: 'droite' }],
    [{ heureFin: '10:00' }, { heureFin: '11:00' }],
    [{ intensite: 3 }, { intensite: 8 }],
    [{ heureDebut: '08:20' }, { heureDebut: '08:30' }],
  ] as Partial<Migraine>[][])('laisse au choix des copies contradictoires', (a, b) => {
    expect(mergeCopies([crise('1', a), crise('2', b)])).toBeNull()
  })
})

describe('choix d’une version', () => {
  it('ne remplace jamais ce que la version gardée indique', () => {
    const kept = crise('1', { heureFin: '10:00', zone: 'gauche', notes: 'a', intensite: 3 })
    const other = crise('2', { heureFin: '11:00', zone: 'droite', notes: 'b', intensite: 8, medocs: [prise] })
    const done = completeFrom(kept, [other])
    expect(done).toEqual({ ...kept, medocs: [prise], intensiteParDefaut: undefined })
    expect(additions(kept, done)).toEqual(['1 prise'])
  })

  it('ne compte pas deux fois une prise ressaisie', () => {
    const done = completeFrom(crise('1', { medocs: [prise] }), [crise('2', { medocs: [{ ...prise, id: 'q' }] })])
    expect(done.medocs).toHaveLength(1)
  })

  it('présente une seule fois les copies identiques, la plus complète d’abord', () => {
    const v = copyVersions([crise('1'), crise('2'), crise('3', { zone: 'gauche' })])
    expect(v.map((x) => [x.migraine.id, x.count])).toEqual([['3', 1], ['2', 2]])
  })
})

describe('mergeDuplicates', () => {
  const copies = [crise('1', { medocs: [prise] }), crise('2', { heureFin: '14:00' }), crise('3')]
  const strip = (l: Migraine[]) =>
    JSON.parse(JSON.stringify(l.map((m) => ({ ...m, updatedAt: '' })))).sort((a: Migraine, b: Migraine) => (a.id < b.id ? -1 : 1))

  function mergeAll() {
    localStorage.setItem('migracount:migraines', JSON.stringify(copies))
    const store = useMigrainesStore()
    const originals = store.duplicates[0]
    const undo = store.mergeDuplicates([{ merged: mergeCopies(originals)!, originals }])
    return { store, undo }
  }

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('« Annuler » restaure toutes les copies', () => {
    const { store, undo } = mergeAll()
    expect(store.migraines).toHaveLength(1)
    expect(store.removedCopies).toHaveLength(1)
    undo()
    expect(strip(store.migraines)).toEqual(strip(copies))
    expect(store.removedCopies).toEqual([])
  })

  it('marque les copies retirées comme supprimées, et permet de les récupérer plus tard', () => {
    const { store } = mergeAll()
    expect(listTombstones().map((t) => t.entityId).sort()).toEqual(['1', '2', '3'].filter((id) => id !== store.migraines[0].id))
    store.recoverCopies(store.removedCopies[0])
    expect(store.migraines).toHaveLength(3)
    expect(listTombstones()).toEqual([])
    expect(store.removedCopies).toEqual([])
  })

  it('« crises différentes » s’annule', () => {
    localStorage.setItem('migracount:migraines', JSON.stringify(copies))
    const store = useMigrainesStore()
    const undo = store.keepAllDistinct(['1', '2', '3'])
    expect(store.duplicates).toEqual([])
    undo()
    expect(store.duplicates).toHaveLength(1)
  })
})
