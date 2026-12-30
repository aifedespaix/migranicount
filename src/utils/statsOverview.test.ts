import { describe, expect, it } from 'vitest'
import type { Migraine } from '../types/migraine'
import {
  barScale, migraineBars, migraineDaysSummary, periodEvolution, momentGrid, momentInsight, rangeWindows, withoutCopies,
} from './statsOverview'
import { countMedicationDays } from './migraineDays'

const today = new Date(2026, 11, 30)
let n = 0
function crise(date: string, over: Partial<Migraine> = {}): Migraine {
  return {
    id: `m${n++}`, date, heureDebut: '08:00', heureFin: '10:00', medocs: [], intensite: 6, avortee: false,
    symptomes: [], zone: null, declencheurs: [], createdAt: date, updatedAt: date, ...over,
  }
}
const prise = { id: 'p', medocId: 'a', nom: 'A', heure: '08:10' }

describe('rangeWindows', () => {
  it('couvre 30 jours glissants, aujourd’hui compris, et les 30 précédents', () => {
    expect(rangeWindows('30j', today)).toEqual({
      current: { start: '2026-12-01', end: '2026-12-30' },
      previous: { start: '2026-11-01', end: '2026-11-30' },
    })
  })
  it('aligne 12 mois sur des mois entiers', () => {
    expect(rangeWindows('12m', today)).toEqual({
      current: { start: '2026-01-01', end: '2026-12-30' },
      previous: { start: '2025-01-01', end: '2025-12-30' },
    })
  })
})

describe('migraineDaysSummary', () => {
  it('compte des jours, pas des crises, et compare à la période précédente', () => {
    const list = [
      crise('2026-12-10'), crise('2026-12-10', { heureDebut: '20:00', heureFin: '22:00' }), crise('2026-12-12'),
      crise('2026-11-01'), crise('2026-11-02'), crise('2026-11-03'),
    ]
    expect(migraineDaysSummary(list, '30j', today)).toEqual({ days: 2, crises: 3, perMonth: 2, change: -1 })
  })
  it('ne compare pas quand la période précédente n’est pas entièrement suivie', () => {
    expect(migraineDaysSummary([crise('2026-12-10'), crise('2026-11-20')], '30j', today).change).toBeNull()
  })
  it('rapporte la moyenne au temps réellement suivi', () => {
    // Suivi depuis 60 jours, sur une période de 12 mois : 4 jours, soit 2 par mois.
    const list = ['2026-11-01', '2026-11-15', '2026-12-05', '2026-12-20'].map((d) => crise(d))
    expect(migraineDaysSummary(list, '12m', today).perMonth).toBe(2)
  })
  it('ne prolonge pas la tendance quand le suivi vient de commencer', () => {
    expect(migraineDaysSummary([crise('2026-12-29'), crise('2026-12-30')], '3m', today).perMonth).toBe(2)
  })
  it('gère une liste vide', () => {
    expect(migraineDaysSummary([], '30j', today)).toEqual({ days: 0, crises: 0, perMonth: 0, change: null })
  })
})

describe('migraineBars', () => {
  it('montre l’intensité maximale jour par jour sur 30 jours', () => {
    const bars = migraineBars([crise('2026-12-30', { intensite: 4 }), crise('2026-12-30', { intensite: 8, heureDebut: '20:00', heureFin: '22:00' })], '30j', today)
    expect(bars).toHaveLength(30)
    expect(bars[29]).toMatchObject({ value: 8, crises: 2, tick: 'auj.' })
  })
  it('compte les jours par semaine et par mois, sur exactement la période', () => {
    const list = [crise('2026-10-01'), crise('2026-12-24'), crise('2026-12-24', { heureDebut: '20:00', heureFin: '22:00' }), crise('2026-12-23')]
    const weeks = migraineBars(list, '3m', today)
    expect(weeks).toHaveLength(13)
    expect(weeks[0]).toMatchObject({ key: rangeWindows('3m', today).current.start, value: 1 })
    expect(weeks[11].value).toBe(1)
    expect(weeks[12]).toMatchObject({ value: 1, crises: 2 })
    const months = migraineBars(list, '12m', today)
    expect(months.map((b) => b.value)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 2])
  })
})

describe('période à partir d’une date', () => {
  it('va de la date choisie à aujourd’hui et compare à la même durée avant', () => {
    expect(rangeWindows({ from: '2026-12-21' }, today)).toEqual({
      current: { start: '2026-12-21', end: '2026-12-30' },
      previous: { start: '2026-12-11', end: '2026-12-20' },
    })
  })
  it('ne laisse pas les mois d’avant la première crise baisser la moyenne ni vider le graphique', () => {
    const list = ['2026-09-01', '2026-10-01', '2026-11-01', '2026-12-30'].map((d) => crise(d))
    expect(migraineDaysSummary(list, { from: '2020-01-01' }, today).perMonth).toBe(1)
    expect(migraineBars(list, { from: '2020-01-01' }, today)[0].key).toBe('2026-09-01')
  })
  it('adapte les barres à la durée, sans perdre de crise', () => {
    const cases = [['2026-12-01', 'jour'], ['2026-09-10', 'semaine'], ['2025-02-15', 'mois'], ['2021-03-04', 'trimestre'], ['2014-01-01', 'annee']] as const
    for (const [from, scale] of cases) {
      const list = [crise(from), crise('2026-12-15'), crise('2026-12-30')]
      const bars = migraineBars(list, { from }, today)
      expect(barScale(list, { from }, today)).toBe(scale)
      expect(bars.length).toBeLessThanOrEqual(45)
      expect(bars.reduce((sum, b) => sum + b.crises, 0)).toBe(3)
    }
  })
  it('compare les 3 premiers et les 3 derniers mois, à partir de 6 mois de suivi', () => {
    const window = { start: '2026-01-01', end: '2026-12-30' }
    const list = [...['01', '04', '07', '10', '13', '16'].map((d) => crise(`2026-01-${d}`)), crise('2026-12-01')]
    expect(periodEvolution(list, window)).toEqual({ first: 2, last: 0.3 })
    expect(periodEvolution([crise('2026-09-01')], window)).toBeNull()
  })
})

describe('withoutCopies', () => {
  it('ne garde qu’une entrée par crise, même si les copies se contredisent', () => {
    const list = [
      crise('2026-12-10'), crise('2026-12-10'),
      crise('2026-12-11', { intensite: 3, updatedAt: '2026-12-11T10:00' }),
      crise('2026-12-11', { intensite: 9, updatedAt: '2026-12-11T12:00' }),
      crise('2026-12-12'),
    ]
    const kept = withoutCopies(list)
    expect(kept.map((m) => m.date).sort()).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
    expect(kept.find((m) => m.date === '2026-12-11')!.intensite).toBe(9)
  })
  it('compte séparément les crises déclarées différentes', () => {
    const list = [crise('2026-12-10'), crise('2026-12-10', { heureDebut: '08:30' })]
    expect(withoutCopies(list, [])).toHaveLength(2)
  })
})

describe('countMedicationDays', () => {
  it('compte une seule fois un jour avec plusieurs prises', () => {
    expect(countMedicationDays([
      crise('2026-12-10', { medocs: [prise] }), crise('2026-12-10', { medocs: [prise] }), crise('2026-12-11'),
    ])).toBe(1)
  })
})

describe('momentGrid', () => {
  it('place une crise au bon moment et au bon jour', () => {
    const grid = momentGrid([crise('2026-12-30', { heureDebut: '18:00' })]) // un mercredi
    expect(grid[3][2]).toBe(1)
  })
  it('ne conclut que si un moment ressort', () => {
    expect(momentInsight(momentGrid([crise('2026-12-30')]))).toMatch(/trop peu/)
    const monday = Array.from({ length: 8 }, () => crise('2026-12-28'))
    expect(momentInsight(momentGrid(monday))).toBe('Elles commencent surtout le matin, et plus souvent le lundi.')
    const spread = Array.from({ length: 28 }, (_, i) =>
      crise(`2026-12-${String(i + 1).padStart(2, '0')}`, { heureDebut: `${String((i % 4) * 6).padStart(2, '0')}:00` }))
    expect(momentInsight(momentGrid(spread))).toMatch(/Aucun moment/)
  })
})
