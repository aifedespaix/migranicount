import { describe, it, expect } from 'vitest'
import { recapTimeline } from './recapTimeline'

const prise = (id: string, heure: string) => ({ id, medocId: null, nom: id, heure })
const base = { date: '2026-12-28', heureDebut: '22:00', heureFin: '02:00', medocs: [] }

describe('recapTimeline', () => {
  it('place les prises entre le début et la fin, même après minuit', () => {
    const t = recapTimeline({ ...base, medocs: [prise('a', '23:00'), prise('b', '00:00'), prise('avant', '21:00'), prise('apres', '03:00')] })
    expect(t).toEqual({ state: 'ended', label: '4h', nextDay: true, marks: [{ id: 'a', at: 25 }, { id: 'b', at: 50 }] })
  })

  it('compte le temps écoulé d’une crise en cours, puis demande la fin après 24 h', () => {
    const m = { ...base, heureFin: null, medocs: [prise('a', '22:30')] }
    expect(recapTimeline(m, new Date('2026-12-28T23:00:00'))).toMatchObject({ state: 'ongoing', label: '1h', marks: [{ at: 50 }] })
    expect(recapTimeline(m, new Date('2026-12-28T22:00:00'))).toMatchObject({ label: 'Vient de commencer', marks: [] })
    expect(recapTimeline(m, new Date('2026-12-30T22:00:00')).label).toBe('Fin à renseigner')
  })

  it('n’invente pas de durée quand la fin est inconnue', () => {
    expect(recapTimeline({ ...base, heureFin: '22:00' })).toMatchObject({ state: 'unknown', label: 'Fin à renseigner' })
  })
})
