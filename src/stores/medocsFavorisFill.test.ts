import { beforeEach, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useMedocsFavorisStore } from './medocsFavoris'

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

it('complète les champs vides sans toucher aux textes de l’utilisateur, et s’annule', () => {
  const store = useMedocsFavorisStore()
  store.restore({ id: 'a', nom: 'Paracétamol 1 gramme', usageCount: 2, description: 'Ma boîte', posologieParJour: 2 })
  store.restore({ id: 'b', nom: 'Tisane', usageCount: 1 })
  expect(store.incomplete.map((f) => f.id)).toEqual(['a'])
  const undo = store.fillMissing()
  const a = () => store.favoris.find((f) => f.id === 'a')!
  expect(a()).toMatchObject({ description: 'Ma boîte', posologieParJour: 2, intervalleHeures: 4, usageCount: 2 })
  expect(a().sideEffects).toBeTruthy()
  expect(store.incomplete).toEqual([])
  store.updateDetails('a', { sideEffects: 'Rien' })
  undo()
  expect(a()).toMatchObject({ description: 'Ma boîte', posologieParJour: 2, sideEffects: 'Rien' })
  expect(a().intervalleHeures).toBeUndefined()
})
