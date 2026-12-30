import { describe, expect, it } from 'vitest'
import { missingValues, referenceValues } from './medocReference'
import { defaultMedications } from '../data/defaultMedications'

describe('medocReference', () => {
  it('ne propose que les champs vides, jamais ceux déjà écrits', () => {
    const missing = missingValues({ nom: 'Élétriptan Relpax', description: 'Ma boîte bleue', posologieParJour: 1, sideEffects: '  ' })
    expect(Object.keys(missing).sort()).toEqual(['expectedEffects', 'intervalleHeures', 'sideEffects'])
  })
  it('reconnaît la même dose écrite autrement', () => {
    expect(referenceValues('Paracétamol 1 gramme')).toMatchObject({ posologieParJour: 3, intervalleHeures: 4 })
  })
  it('écarte ce qui dépend de la dose quand elle diffère', () => {
    const v = referenceValues('Élétriptan 20 mg')
    expect(v.posologieParJour).toBeUndefined()
    expect(v.intervalleHeures).toBeUndefined()
    expect(v.description).toBe('Triptan, traitement de la crise de migraine avec ou sans aura.')
    expect(referenceValues('Propranolol LP').description).not.toMatch(/\d/)
  })
  it('ne propose rien pour un médicament inconnu ou composé', () => {
    expect(referenceValues('Machin')).toEqual({})
    expect(referenceValues('Lamaline')).toEqual({})
  })
  it('chaque médicament de base a une description, des effets et une source', () => {
    for (const m of defaultMedications) {
      expect(missingValues({ nom: m.nom }), m.nom).toMatchObject({
        description: m.description, expectedEffects: m.expectedEffects, sideEffects: m.sideEffects,
      })
      expect(m.source?.url, m.nom).toMatch(/^https:/)
    }
  })
})
