import { describe, expect, it } from 'vitest'
import type { MedocFavori, Migraine } from '../types/migraine'
import { buildReport, figures, reportWindow, treatmentText } from './report'
import { treatmentChanges } from './treatmentChange'

const today = new Date(2026, 11, 30)
let n = 0
const crise = (date: string, over: Partial<Migraine> = {}): Migraine => ({
  id: `m${n++}`, date, heureDebut: '08:00', heureFin: '12:00', medocs: [], intensite: 6, avortee: false,
  symptomes: [], zone: null, declencheurs: [], createdAt: date, updatedAt: date, ...over,
})
const prise = (nom: string, soulagement?: 'oui' | 'partiel' | 'non') =>
  ({ id: `p${n++}`, medocId: nom, nom, heure: '08:10', soulagement })
const fond = (startDate: string, endDate: string | null = null): MedocFavori => ({
  id: 'f', nom: 'Propranolol', usageCount: 0, isLongTermTreatment: true,
  treatmentPeriods: [{ id: 't', startDate, endDate, updatedAt: '' }],
})
/** `perMonth` crises réparties dans chacun des mois donnés. */
const spreadOver = (months: string[], perMonth: number) =>
  months.flatMap((m) => Array.from({ length: perMonth }, (_, i) => crise(`${m}-${String(i * 2 + 1).padStart(2, '0')}`)))

describe('reportWindow', () => {
  it('compte le mois en cours à partir du 15, sinon l’ajoute aux mois complets', () => {
    expect(reportWindow(3, today).start).toBe('2026-10-01')
    expect(reportWindow(3, new Date(2027, 0, 4)).start).toBe('2026-10-01')
  })
})

describe('buildReport', () => {
  it('sans crise, pas de bilan', () => {
    expect(buildReport([], [], 3, today)).toBeNull()
  })

  it('écarte l’intensité non notée et le dit', () => {
    const r = buildReport([crise('2026-10-01', { intensite: 8 }), crise('2026-11-02', { intensite: 5, intensiteParDefaut: true })], [], 3, today)!
    expect(r.intensity).toEqual({ median: 8, min: 8, max: 8 })
    expect(r.limits.join(' ')).toContain('Intensité non notée pour 1 crise')
    expect(r.calendar[1].days[1].level).toBe(4)
  })

  it('compte les jours de prise par médicament et par mois, avec le repère de son type', () => {
    const r = buildReport([
      crise('2026-10-05', { medocs: [prise('Sumatriptan', 'non'), prise('Sumatriptan', 'oui')] }),
      crise('2026-12-05', { medocs: [prise('Sumatriptan', 'partiel'), prise('Doliprane')] }),
    ], [], 3, today)!
    expect(r.meds[0]).toMatchObject({ nom: 'Sumatriptan', limit: 10, days: [1, 0, 1], relief: { oui: 1, partiel: 1, non: 1, unknown: 0 } })
    expect(r.meds[1]).toMatchObject({ nom: 'Doliprane', limit: 15, days: [0, 0, 1] })
    expect(new Set(r.letters.map((l) => l.letter)).size).toBe(2)
  })

  it('ne montre les activités arrêtées que si la question a une réponse', () => {
    expect(buildReport([crise('2026-10-01')], [], 3, today)!.stopped).toBeNull()
    const r = buildReport([crise('2026-10-01', { activitesArretees: true }), crise('2026-10-09')], [], 3, today)!
    expect(figures(r).at(-1)).toMatchObject({ value: '1 sur 1', detail: '1 sans réponse' })
  })

  it('commence au début du suivi quand il est plus récent que la période', () => {
    const r = buildReport([crise('2026-12-20')], [], 3, today)!
    expect(r.startsLate).toBe(true)
    expect(r.window.start).toBe('2026-12-20')
    expect(r.perMonth).toBe(1)
    expect(r.chart.map((m) => m.key)).toEqual(['2026-12'])
  })

  it('sur 12 mois, garde le tableau et le calendrier aux 3 derniers', () => {
    const r = buildReport(spreadOver(['2026-02', '2026-08', '2026-12'], 3), [], 12, today)!
    expect(r.chart.at(-1)!.key).toBe('2026-12')
    expect(r.chart[0].key).toBe('2026-02')
    expect(r.calendar).toHaveLength(3)
  })
})

describe('période à partir d’une date', () => {
  it('ne compte rien avant la date, ni crise ni prise, et le dit', () => {
    const list = ['2026-08-05', '2026-11-05', '2026-11-20', '2026-12-05'].map((d) => crise(d, { medocs: [prise('Sumatriptan')] }))
    const r = buildReport(list, [], { from: '2026-11-10' }, today)!
    expect(r).toMatchObject({ crises: 2, migraineDays: 2, window: { start: '2026-11-10' }, startsLate: false })
    expect(r.tableMonths.map((m) => m.key)).toEqual(['2026-11', '2026-12'])
    expect(r.tableMonths[0]).toMatchObject({ migraineDays: 1, partial: true })
    expect(r.meds[0].days).toEqual([1, 1])
    expect(r.calendar[0].days[4].outside).toBe(true)
    expect(r.limits.join(' ')).toContain('à partir du 10 novembre 2026')
    expect(r.chart.find((b) => b.key === '2026-08')).toMatchObject({ inPeriod: false, value: 1 })
  })
  it('passe à une barre par trimestre, puis par an, en gardant des jours par mois', () => {
    const quarters = buildReport(spreadOver(['2025-01', '2025-02', '2025-03', '2026-12'], 6), [], { from: '2025-01-01' }, today)!
    expect(quarters.chart).toHaveLength(8)
    expect(quarters.chart[0]).toMatchObject({ short: '2025', long: 'janvier à mars 2025', value: 6 })
    expect(quarters.chart[1].short).toBe('T2')
    expect(quarters.tableMonths).toHaveLength(3)
    const years = buildReport(spreadOver(['2021-05', '2026-12'], 6), [], { from: '2021-05-01' }, today)!
    expect(years.chart.map((b) => b.short)).toEqual(['2021', '2022', '2023', '2024', '2025', '2026'])
  })
})

describe('treatmentChanges', () => {
  it('compare les 3 mois avant et les 3 derniers mois, en jours de migraine', () => {
    const list = [...spreadOver(['2026-07', '2026-08', '2026-09'], 10), ...spreadOver(['2026-10', '2026-11', '2026-12'], 5)]
    const [t] = treatmentChanges(list, [fond('2026-10-01')], today)
    expect(t.before).toBeGreaterThan(9)
    expect(t.since).toBeCloseTo(4.9, 1)
    expect(t.changePct).toBeLessThan(-45)
  })
  it('ne conclut pas sans suivi avant, ni pour un traitement tout récent', () => {
    const list = spreadOver(['2026-11', '2026-12'], 5)
    expect(treatmentChanges(list, [fond('2026-11-01')], today)[0].before).toBeNull()
    const recent = treatmentChanges(list, [fond('2026-12-20')], today)[0]
    expect(recent.since).toBeNull()
    expect(treatmentText(recent).text).toMatch(/Trop récent/)
  })
  it('n’appelle pas « avant » un temps déjà passé sous ce traitement', () => {
    const med = fond('2026-10-01')
    med.treatmentPeriods!.push({ id: 'old', startDate: '2026-06-01', endDate: '2026-08-15', updatedAt: '' })
    expect(treatmentChanges(spreadOver(['2026-05', '2026-09', '2026-12'], 5), [med], today)[0].before).toBeNull()
  })
})
