import { describe, expect, it } from 'vitest'
import type { Migraine } from '../types/migraine'
import { keyStats } from './keyStats'

const now = new Date(2026, 11, 30, 14)
function crisis(date: string, withMed = false): Migraine {
  return { date, heureDebut: '08:00', heureFin: null, medocs: withMed ? [{ id: 'p', medocId: null, nom: 'A', heure: '10:00' }] : [] } as unknown as Migraine
}

describe('keyStats', () => {
  it('compte des jours distincts, pas des crises', () => {
    const s = keyStats([crisis('2026-12-20', true), crisis('2026-12-20', true), crisis('2026-12-22')], now)
    expect(s).toEqual({ lastDate: '2026-12-22', migraineDays: 2, medicationDays: 1 })
  })
  it("inclut aujourd'hui et le 29e jour précédent, pas le 30e", () => {
    const s = keyStats([crisis('2026-12-30'), crisis('2026-12-01'), crisis('2026-11-30')], now)
    expect(s.migraineDays).toBe(2)
  })
  it('sans crise, aucune date', () => {
    expect(keyStats([], now).lastDate).toBeNull()
  })
})
