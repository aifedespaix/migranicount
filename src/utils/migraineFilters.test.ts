import { describe, it, expect } from 'vitest'
import { emptyFilters, filterChoices, filterMigraines, periodBounds } from './migraineFilters'
import type { Migraine } from '../types/migraine'

function makeMigraine(overrides: Partial<Migraine>): Migraine {
  return {
    id: 'x', date: '2026-06-01', heureDebut: '08:00', heureFin: '10:00',
    medocs: [], intensite: 5, avortee: false, symptomes: [],
    zone: null, declencheurs: [], createdAt: '', updatedAt: '',
    ...overrides,
  }
}

describe('filterMigraines', () => {
  it('returns all migraines when no filters are given', () => {
    const data = [makeMigraine({ id: 'a' }), makeMigraine({ id: 'b' })]
    expect(filterMigraines(data, {})).toHaveLength(2)
  })

  it('filters by keyword matching a médoc name', () => {
    const data = [
      makeMigraine({ id: 'a', medocs: [{ id: '1', nom: 'Triptan', heure: '08:00', medocId: null }] }),
      makeMigraine({ id: 'b', medocs: [{ id: '2', nom: 'Doliprane', heure: '08:00', medocId: null }] }),
    ]
    const result = filterMigraines(data, { keyword: 'triptan' })
    expect(result.map((m) => m.id)).toEqual(['a'])
  })

  it('filters by keyword matching notes, case- and accent-insensitive', () => {
    const data = [
      makeMigraine({ id: 'a', notes: 'Crise après café' }),
      makeMigraine({ id: 'b', notes: 'Sans rapport' }),
    ]
    const result = filterMigraines(data, { keyword: 'CAFE' })
    expect(result.map((m) => m.id)).toEqual(['a'])
  })

  it('filters by keyword matching a déclencheur', () => {
    const data = [
      makeMigraine({ id: 'a', declencheurs: [{ id: 'd1', nom: 'stress' }, { id: 'd2', nom: 'fatigue' }] }),
      makeMigraine({ id: 'b', declencheurs: [{ id: 'd3', nom: 'alcool' }] }),
    ]
    const result = filterMigraines(data, { keyword: 'fatigue' })
    expect(result.map((m) => m.id)).toEqual(['a'])
  })

  it('filters by keyword matching the zone label', () => {
    const data = [
      makeMigraine({ id: 'a', zone: 'bilaterale' }),
      makeMigraine({ id: 'b', zone: 'nuque' }),
    ]
    const result = filterMigraines(data, { keyword: 'bilat' })
    expect(result.map((m) => m.id)).toEqual(['a'])
  })

  it('filters by month', () => {
    const data = [
      makeMigraine({ id: 'a', date: '2026-06-15' }),
      makeMigraine({ id: 'b', date: '2026-05-15' }),
    ]
    const result = filterMigraines(data, { dateFrom: '2026-06-01', dateTo: '2026-06-30' })
    expect(result.map((m) => m.id)).toEqual(['a'])
  })

  it('combines keyword and month with AND', () => {
    const data = [
      makeMigraine({ id: 'a', date: '2026-06-15', notes: 'café' }),
      makeMigraine({ id: 'b', date: '2026-05-15', notes: 'café' }),
      makeMigraine({ id: 'c', date: '2026-06-15', notes: 'rien' }),
    ]
    const result = filterMigraines(data, { keyword: 'café', dateFrom: '2026-06-01' })
    expect(result.map((m) => m.id)).toEqual(['a'])
  })

  it('treats empty-string keyword/month as no filter', () => {
    const data = [makeMigraine({ id: 'a' }), makeMigraine({ id: 'b' })]
    expect(filterMigraines(data, emptyFilters())).toHaveLength(2)
  })
})

describe('rubriques de filtres', () => {
  const prise = (nom: string) => ({ id: nom, nom, heure: '08:00', medocId: null })
  const data = [
    makeMigraine({ id: 'a', medocs: [prise('Triptan')], intensite: 8, zone: 'gauche' }),
    makeMigraine({ id: 'b', medocs: [prise('triptan '), prise('Doliprane')], intensite: 3 }),
    makeMigraine({ id: 'c', intensite: 7, intensiteParDefaut: true }),
  ]
  const ids = (f: object) => filterMigraines(data, { ...emptyFilters(), ...f }).map((m) => m.id)

  it('un choix suffit dans une rubrique, toutes les rubriques comptent', () => {
    expect(ids({ medocs: ['triptan', 'doliprane'] })).toEqual(['a', 'b'])
    expect(ids({ medocs: ['triptan'], intensites: ['Forte'] })).toEqual(['a'])
  })

  it('retrouve les crises sans traitement', () => {
    expect(ids({ medocs: [''] })).toEqual(['c'])
  })

  it("n'attribue pas d'intensité à une crise dont elle n'a pas été notée", () => {
    expect(ids({ intensites: ['Forte'] })).toEqual(['a'])
  })

  it('compte ce que donnerait chaque choix, compte tenu des autres rubriques', () => {
    const f = { ...emptyFilters(), medocs: ['doliprane'], intensites: ['Forte'] }
    expect(filterChoices(data, f, 'medocs')).toEqual([
      { value: 'triptan', label: 'Triptan', count: 1 },
      { value: 'doliprane', label: 'Doliprane', count: 0 },
      { value: '', label: 'Sans traitement', count: 0 },
    ])
  })

  it('calcule les périodes, y compris vers un mois plus court', () => {
    expect(periodBounds({ periode: '30j' }, new Date(2026, 11, 30)).from).toBe('2026-12-01')
    expect(periodBounds({ periode: '3mois' }, new Date(2026, 4, 31)).from).toBe('2026-02-28')
  })
})
