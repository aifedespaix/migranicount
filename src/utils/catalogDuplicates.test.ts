import { describe, it, expect } from 'vitest'
import { dosesOf, findCatalogDuplicates, similarity } from './catalogDuplicates'
import { pairKey } from '../storage/duplicatesRepository'
import { DEFAULT_DECLENCHEURS, DEFAULT_SYMPTOMES } from '../data/defaultTags'
import { defaultMedications } from '../data/defaultMedications'
import { moleculesOf } from '../lib/molecules'

const list = (...noms: string[]) => noms.map((nom, i) => ({ id: `e${i}`, nom }))

describe('similarity, médicaments', () => {
  it.each([
    ['Paracétamol', 'Paracétamol 1 gramme'],
    ['Paracétamol', 'Paracétamol ingramme'],
    ['Paracétamol 1g', 'paracetamol 500 mg'],
    ['Élétriptan', 'Eletriptan (Relpax)'],
    ['Élétriptan', 'Relpax'],
    ['Élétriptan Relpax', 'Eletriptan 40'],
    ['Élé triptan', 'Eletriptan'],
    ['Doliprane', 'Paracétamol'],
    ['Tisane maison', 'Tisanes maison'],
  ])('%s et %s : à proposer', (a, b) => expect(similarity(a, b, 'medoc')).toBeTruthy())

  it.each([
    ['Eletriptan', 'Almotriptan'],
    ['Naratriptan', 'Zolmitriptan'],
    ['Paracétamol', 'Paracétamol codéine'],
    ['Paracétamol', 'Codoliprane'],
    ['Vitamine B2', 'Vitamine B12'],
    ['Propranolol', 'Métoprolol'],
  ])('%s et %s : à ne pas proposer', (a, b) => expect(similarity(a, b, 'medoc')).toBeNull())

  it('aucun médicament proposé par l’appli ne ressemble à un autre', () => {
    const entries = defaultMedications.map((m) => ({ id: m.nom, nom: m.nom }))
    expect(findCatalogDuplicates(entries, 'medoc')).toEqual([])
    for (const m of defaultMedications) expect(moleculesOf(m.nom)).toHaveLength(1)
  })
})

describe('similarity, symptômes et déclencheurs', () => {
  it.each([
    ['Fatigue', 'Fatigué'],
    ['Émotion', 'Émotions fortes'],
    ['Photophobie', 'Sensibilité à la lumière'],
    ['Nez qui coule', 'Écoulement nasal'],
    ['Vomissement', 'Vomissements'],
  ])('%s et %s : à proposer', (a, b) => expect(similarity(a, b, 'symptome')).toBeTruthy())

  it.each([
    ['Manque de sommeil', 'Excès de sommeil'],
    ['Bruit', 'Fruit'],
    ['Chaleur', 'Douleur'],
  ])('%s et %s : à ne pas proposer', (a, b) => expect(similarity(a, b, 'declencheur')).toBeNull())
})

describe('dosesOf', () => {
  it('compare les doses dans la même unité', () => {
    expect(dosesOf('Paracétamol 1 g')).toEqual(['1000 mg'])
    expect(dosesOf('Paracétamol un gramme')).toEqual(['1000 mg'])
    expect(dosesOf('Paracétamol 1000mg')).toEqual(['1000 mg'])
    expect(dosesOf('Zolmitriptan 2,5 mg')).toEqual(['2.5 mg'])
    expect(dosesOf('Eletriptan 40')).toEqual(['40 mg'])
    expect(dosesOf('Vitamine B12')).toEqual([])
  })
})

describe('findCatalogDuplicates', () => {
  it('réunit les trois élétriptans', () => {
    const groups = findCatalogDuplicates(list('Élétriptan', 'Ibuprofène', 'Eletriptan', 'Élétriptan Relpax'), 'medoc')
    expect(groups).toHaveLength(1)
    expect(groups[0].entries.map((e) => e.nom).sort()).toEqual(['Eletriptan', 'Élétriptan', 'Élétriptan Relpax'].sort())
  })

  it('ne réunit jamais deux éléments par défaut', () => {
    for (const [tags, type] of [[DEFAULT_SYMPTOMES, 'symptome'], [DEFAULT_DECLENCHEURS, 'declencheur']] as const) {
      const entries = [...tags.map((t) => ({ ...t, isDefault: true })), { id: 'x', nom: 'Sommeil' }, { id: 'y', nom: 'Sensibilité' }]
      for (const g of findCatalogDuplicates(entries, type)) {
        expect(g.entries.filter((e) => 'isDefault' in e && e.isDefault).length).toBeLessThanOrEqual(1)
      }
    }
  })

  it('ne repropose pas ce que l’utilisateur a déclaré différent', () => {
    expect(findCatalogDuplicates(list('Stress', 'Stress au travail'), 'declencheur', [pairKey('e0', 'e1')])).toEqual([])
  })
})
