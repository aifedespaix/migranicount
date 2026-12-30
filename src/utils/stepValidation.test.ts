import { describe, it, expect } from 'vitest'
import { isEndMissing, stepMissingCount } from './stepValidation'
import { averageDurationMinutes, durationStats, durationDistribution } from './stats'
import type { Migraine } from '../types/migraine'

const now = new Date('2026-12-22T12:00:00')
const base = { date: '2026-12-22', heureDebut: '08:00', heureFin: null, zone: null }

describe('isEndMissing', () => {
  it("ne signale pas une crise réellement en cours", () => {
    expect(isEndMissing(base, now)).toBe(false)
  })
  it('rappelle une crise en cours depuis plus de 24 h', () => {
    expect(isEndMissing({ ...base, date: '2026-12-20' }, now)).toBe(true)
  })
  it('signale une fin inconnue (égale au début), pas une fin connue', () => {
    expect(isEndMissing({ ...base, heureFin: '08:00' }, now)).toBe(true)
    expect(isEndMissing({ ...base, heureFin: '10:00' }, now)).toBe(false)
  })
  it('zone absente', () => {
    expect(stepMissingCount('zone', base, now)).toBe(1)
    expect(stepMissingCount('zone', { ...base, zone: 'nuque' }, now)).toBe(0)
  })
})

it('une fin inconnue ne compte pas comme 0 min dans les durées', () => {
  const list = [
    { heureDebut: '08:00', heureFin: '10:00' },
    { heureDebut: '08:00', heureFin: '08:00' },
    { heureDebut: '08:00', heureFin: null },
  ] as Migraine[]
  expect(averageDurationMinutes(list)).toBe(120)
  expect(durationStats(list).avgMin).toBe(120)
  expect(durationDistribution(list).reduce((n, b) => n + b.count, 0)).toBe(1)
})
