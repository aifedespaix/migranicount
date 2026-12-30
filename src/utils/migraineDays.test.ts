import { describe, expect, it } from 'vitest'
import type { Migraine } from '../types/migraine'
import { countMigraineDays, intakeDate, medicationDates, migraineDates } from './migraineDays'

function crise(over: Partial<Migraine>): Migraine {
  return {
    id: 'm', date: '2026-12-10', heureDebut: '22:00', heureFin: null, medocs: [], intensite: 6, avortee: false,
    symptomes: [], zone: null, declencheurs: [], createdAt: '', updatedAt: '', ...over,
  }
}
const prise = (heure: string) => ({ id: heure, medocId: null, nom: 'A', heure })

describe('migraineDates', () => {
  it('compte les deux dates d’une crise qui passe minuit', () => {
    expect(migraineDates(crise({ heureFin: '03:00' }))).toEqual(['2026-12-10', '2026-12-11'])
  })
  it('ignore un débordement de moins de 30 minutes', () => {
    expect(migraineDates(crise({ heureFin: '00:29' }))).toEqual(['2026-12-10'])
    expect(migraineDates(crise({ heureFin: '00:30' }))).toHaveLength(2)
  })
  it('ne compte que le début quand la fin est inconnue ou à venir', () => {
    expect(migraineDates(crise({}))).toEqual(['2026-12-10'])
    expect(migraineDates(crise({ heureFin: '22:00' }))).toEqual(['2026-12-10'])
  })
  it('compte dans une fenêtre une crise commencée la veille', () => {
    expect(countMigraineDays([crise({ heureFin: '03:00' })], { start: '2026-12-11', end: '2026-12-31' })).toBe(1)
  })
})

describe('intakeDate', () => {
  it('place au lendemain une prise faite après minuit', () => {
    const m = crise({ heureFin: '03:00', medocs: [prise('22:30'), prise('01:00')] })
    expect(medicationDates(m)).toEqual(['2026-12-10', '2026-12-11'])
  })
  it('garde le même jour une prise faite un peu avant le début noté', () => {
    expect(intakeDate(crise({ heureDebut: '10:00', heureFin: '14:00' }), prise('09:30'))).toBe('2026-12-10')
    expect(intakeDate(crise({ heureDebut: '10:00' }), prise('09:30'))).toBe('2026-12-10')
    expect(intakeDate(crise({}), prise('01:00'))).toBe('2026-12-11')
  })
})
