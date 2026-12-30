import { describe, expect, it, vi } from 'vitest'
import type { MedocFavori, Migraine } from '../types/migraine'
import { COLLECTIONS, planChanges } from '../../scripts/pb-schema.mjs'
import { medocToRemote, migraineToRemote } from './pbSync'

vi.mock('./pocketbase', () => ({ pb: { authStore: { record: { id: 'u' }, isValid: true } } }))

type Field = { name: string; required?: boolean }
const fieldsOf = (name: string): string[] =>
  COLLECTIONS.find((c) => c.name === name)!.fields.map((f) => f.name)
const upToDate = () => [
  ...COLLECTIONS.map((c) => ({ id: c.name, name: c.name, fields: [{ name: 'id' }, ...c.fields] as Field[] })),
  { id: 'users', name: 'users', fields: [], deleteRule: 'id = @request.auth.id', authToken: { duration: 180 * 86400 } },
]

describe('schéma PocketBase', () => {
  it('contient tout ce que l’appli envoie : PocketBase ignore en silence un champ inconnu', () => {
    expect(fieldsOf('migraines')).toEqual(expect.arrayContaining(Object.keys(migraineToRemote({} as Migraine))))
    expect(fieldsOf('medocs_favoris')).toEqual(expect.arrayContaining(Object.keys(medocToRemote({} as MedocFavori))))
  })
  it('ne change rien quand tout est à jour', () => {
    expect(planChanges(upToDate())).toEqual([])
  })
  it('ajoute le champ manquant et garde tous les champs du serveur, même inconnus', () => {
    const server = upToDate()
    server[0].fields = [...server[0].fields.filter((f: Field) => f.name !== 'details'), { name: 'ajouteAlaMain' }]
    const steps = planChanges(server)
    expect(steps).toHaveLength(1)
    const { fields } = steps[0].data as { fields: Field[] }
    expect(fields.slice(0, -1)).toEqual(server[0].fields)
    expect(fields.at(-1)!.name).toBe('details')
  })
})
