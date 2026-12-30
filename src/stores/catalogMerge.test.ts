import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCatalogMergeStore } from './catalogMerge'
import { useMigrainesStore } from './migraines'
import { useMedocsFavorisStore } from './medocsFavoris'
import { useSymptomesStore } from './symptomes'
import { exportAll, importAll, listMigraines, listSymptomesCustom, listDeclencheursFavoris } from '../storage/migraineRepository'
import { setJSON } from '../storage/storage'
import { efficacyRanking, medocEfficacy } from '../utils/stats'
import type { MedocPris } from '../types/migraine'

const base = {
  heureDebut: '08:00', heureFin: null, intensite: 6, zone: null, symptomes: [], declencheurs: [], medocs: [],
}
const prise = (id: string, medocId: string | null, nom: string): MedocPris => ({ id, medocId, nom, heure: '09:00' })

function crise(date: string, over: Record<string, unknown>) {
  return useMigrainesStore().save({ ...base, date, avortee: false, ...over })
}
const byNom = (type: 'medoc' | 'symptome' | 'declencheur', nom: string) =>
  useCatalogMergeStore().entries[type].find((e) => e.nom === nom)!

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('fusion de médicaments', () => {
  it('trois élétriptans, dont un sans id et un retiré du catalogue : un seul, taux recalculé sur toutes les prises', () => {
    const medocs = useMedocsFavorisStore()
    medocs.restore({ id: 'a', nom: 'Élétriptan', usageCount: 4 })
    medocs.restore({ id: 'b', nom: 'Élétriptan Relpax', usageCount: 1, description: 'Comprimés 40mg', posologieParJour: 2 })
    // a : 3 sur 4 (75 %), b : 1 sur 1 (100 %), sans id : 0 sur 1, retiré : 1 sur 2
    ;[true, true, true, false].forEach((avortee, i) => crise(`2026-01-0${i + 1}`, { avortee, medocs: [prise(`a${i}`, 'a', 'Élétriptan')] }))
    crise('2026-02-01', { avortee: true, medocs: [prise('b0', 'b', 'Élétriptan Relpax')] })
    crise('2026-02-02', { medocs: [prise('n0', null, 'eletriptan')] })
    crise('2026-02-03', { avortee: true, medocs: [prise('o0', 'orphelin', 'Eletriptan 40 mg')] })
    crise('2026-02-04', { medocs: [prise('o1', 'orphelin', 'Eletriptan 40 mg')] })
    expect(medocEfficacy(listMigraines())).toHaveLength(4)

    const store = useCatalogMergeStore()
    const group = store.groups.medoc[0].entries
    expect(group).toHaveLength(4)
    const kept = group.find((e) => e.id === 'b')!
    store.merge('medoc', kept, group.filter((e) => e !== kept))

    expect(medocEfficacy(listMigraines())).toEqual([
      expect.objectContaining({ nom: 'Élétriptan Relpax', total: 8, avortee: 5, pctAvortee: 63 }),
    ])
    expect(efficacyRanking(listMigraines()).length).toBeLessThanOrEqual(1)
    expect(medocs.favoris).toEqual([expect.objectContaining({ id: 'b', description: 'Comprimés 40mg', usageCount: 5 })])
    const first = listMigraines().find((m) => m.date === '2026-01-01')!.medocs[0]
    expect(first).toMatchObject({ medocId: 'b', nom: 'Élétriptan Relpax', nomOrigine: 'Élétriptan', posologieParJour: 2 })
    expect(store.groups.medoc).toEqual([])
  })

  it('garder le nom pauvre récupère quand même la fiche de l’autre', () => {
    const medocs = useMedocsFavorisStore()
    medocs.restore({ id: 'a', nom: 'Paracétamol', usageCount: 0 })
    medocs.restore({ id: 'b', nom: 'Paracétamol 1 g', usageCount: 0, posologieParJour: 3, description: 'Antalgique' })
    useCatalogMergeStore().merge('medoc', byNom('medoc', 'Paracétamol'), [byNom('medoc', 'Paracétamol 1 g')])
    expect(medocs.favoris).toEqual([
      expect.objectContaining({ id: 'a', nom: 'Paracétamol', posologieParJour: 3, description: 'Antalgique' }),
    ])
  })

  it('garder un nom retiré du catalogue l’y remet', () => {
    const medocs = useMedocsFavorisStore()
    medocs.restore({ id: 'a', nom: 'élétriptan', usageCount: 0, posologieParJour: 2 })
    crise('2026-01-01', { medocs: [prise('p', 'vieux', 'Élétriptan')] })
    const store = useCatalogMergeStore()
    const record = store.merge('medoc', byNom('medoc', 'Élétriptan'), [byNom('medoc', 'élétriptan')])
    expect(medocs.favoris).toEqual([expect.objectContaining({ nom: 'Élétriptan', posologieParJour: 2 })])
    expect(listMigraines()[0].medocs[0].medocId).toBe(medocs.favoris[0].id)
    store.undo(record)
    expect(medocs.favoris.map((f) => f.nom)).toEqual(['élétriptan'])
  })

  it('annuler sépare à nouveau, sans perdre ce qui a changé depuis', () => {
    const medocs = useMedocsFavorisStore()
    medocs.restore({ id: 'a', nom: 'Doliprane', usageCount: 2 })
    medocs.restore({ id: 'b', nom: 'Paracétamol', usageCount: 1, description: 'x' })
    const m = crise('2026-01-01', { medocs: [prise('p', 'a', 'Doliprane'), prise('q', 'b', 'Paracétamol')] })
    const store = useCatalogMergeStore()
    const record = store.merge('medoc', byNom('medoc', 'Paracétamol'), [byNom('medoc', 'Doliprane')])
    const migraines = useMigrainesStore()
    migraines.save({ ...migraines.getById(m.id)!, intensite: 9 })
    store.undo(record)
    const back = migraines.getById(m.id)!
    expect(back.intensite).toBe(9)
    expect(back.medocs.map((p) => p.nom)).toEqual(['Doliprane', 'Paracétamol'])
    expect(back.medocs[0].nomOrigine).toBeUndefined()
    const doliprane = medocs.favoris.find((f) => f.nom === 'Doliprane')!
    expect(back.medocs[0].medocId).toBe(doliprane.id)
    expect(store.history).toEqual([])
  })
})

describe('fusion de symptômes', () => {
  it('dans un symptôme par défaut : crises mises à jour, sans doublon dans une même crise', () => {
    const tag = useSymptomesStore().add('Nez bouché qui coule')
    const defaut = { id: 'default-nez-qui-coule', nom: 'Nez qui coule' }
    const m = crise('2026-01-01', { symptomes: [tag, defaut] })
    const store = useCatalogMergeStore()
    const record = store.merge('symptome', byNom('symptome', 'Nez qui coule'), [byNom('symptome', tag.nom)])
    expect(useMigrainesStore().getById(m.id)!.symptomes).toEqual([defaut])
    expect(listSymptomesCustom()).toEqual([])
    // Un appareil en retard, ou un brouillon, qui parle encore de l'ancien.
    expect(crise('2026-01-02', { symptomes: [tag] }).symptomes).toEqual([defaut])
    store.undo(record)
    expect(useMigrainesStore().getById(m.id)!.symptomes.map((t) => t.nom).sort()).toEqual([defaut.nom, tag.nom].sort())
    expect(listSymptomesCustom().map((t) => t.nom)).toEqual([tag.nom])
  })
})

describe('nouveaux éléments par défaut', () => {
  it('reprennent ceux du même nom déjà créés, dans les crises aussi', () => {
    setJSON('schemaVersion', 5)
    setJSON('symptomesCustom', [{ id: 's1', nom: 'fatigue' }, { id: 's2', nom: 'Rots' }])
    setJSON('declencheursFavoris', [{ id: 'd1', nom: 'Fatigue' }, { id: 'd2', nom: 'Anxiété sociale' }])
    setJSON('migraines', [{ ...base, id: 'm', date: '2026-01-01', avortee: false, updatedAt: 'x', createdAt: 'x',
      symptomes: [{ id: 's1', nom: 'fatigue' }], declencheurs: [{ id: 'd1', nom: 'Fatigue' }] }])
    expect(listMigraines()[0]).toMatchObject({
      updatedAt: 'x',
      symptomes: [{ id: 'default-symptome-fatigue', nom: 'Fatigue' }],
      declencheurs: [{ id: 'default-declencheur-fatigue', nom: 'Fatigue' }],
    })
    expect(listSymptomesCustom().map((t) => t.nom)).toEqual(['Rots'])
    expect(listDeclencheursFavoris()).toEqual([])
  })
})

describe('import d’un fichier plus ancien que la fusion', () => {
  it('ne fait pas revenir le doublon et garde l’élément qui l’a remplacé', () => {
    const medocs = useMedocsFavorisStore()
    medocs.restore({ id: 'a', nom: 'Doliprane', usageCount: 0 })
    crise('2026-01-01', { medocs: [prise('p', 'a', 'Doliprane')] })
    const file = exportAll()
    medocs.restore({ id: 'b', nom: 'Paracétamol', usageCount: 0 })
    useCatalogMergeStore().merge('medoc', byNom('medoc', 'Paracétamol'), [byNom('medoc', 'Doliprane')])
    importAll(file)
    medocs.refresh()
    expect(medocs.favoris.map((f) => f.id)).toEqual(['b'])
    expect(listMigraines()[0].medocs[0].medocId).toBe('b')
  })
})
