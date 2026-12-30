import { describe, expect, it } from 'vitest'
import type { Migraine } from '../types/migraine'
import { kindOfMed, monthlyLimit, overuseSummary } from './medicationOveruse'

const window = { start: '2026-12-01', end: '2026-12-31' }
const crise = (day: number, ...noms: string[]) => ({
  date: `2026-12-${String(day).padStart(2, '0')}`, heureDebut: '08:00', heureFin: '10:00',
  medocs: noms.map((nom) => ({ id: nom, medocId: null, nom, heure: '08:10' })),
}) as unknown as Migraine

describe('kindOfMed', () => {
  it.each([
    ['Sumatriptan (Imigrane)', 'triptan', 10],
    ['Doliprane 1000', 'simple', 15],
    ['Advil', 'simple', 15],
    ['Codoliprane', 'association', 10],
    ['Prontalgine', 'association', 10],
    ['Tramadol', 'opioide', 10],
    ['Dihydroergotamine (Diergospray)', 'ergot', 10],
    ['Métoclopramide (Primpéran)', 'autre', null],
    ['Tisane de mamie', 'inconnu', null],
  ])('%s : %s', (nom, kind, limit) => {
    expect(kindOfMed(nom)).toBe(kind)
    expect(monthlyLimit(kindOfMed(nom))).toBe(limit)
  })
})

describe('overuseSummary', () => {
  it('retient 15 jours avec des antalgiques simples seulement, 10 dès qu’un triptan s’y ajoute', () => {
    expect(overuseSummary([crise(1, 'Doliprane'), crise(2, 'Advil')], window)).toEqual({ days: 2, limit: 15 })
    expect(overuseSummary([crise(1, 'Doliprane'), crise(2, 'Sumatriptan')], window)).toEqual({ days: 2, limit: 10 })
  })
  it('ne compte pas un médicament contre la nausée, et reste prudent avec un médicament inconnu', () => {
    expect(overuseSummary([crise(1, 'Primpéran')], window).days).toBe(0)
    expect(overuseSummary([crise(1, 'Tisane')], window)).toEqual({ days: 1, limit: 10 })
  })
})
