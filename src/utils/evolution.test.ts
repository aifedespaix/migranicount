import { describe, it, expect } from 'vitest'
import { intakeMinutes, intensityOn, isFollowed, isTrivial, momentsOf, noteMoment, overallIntensity, suggestionAt } from './evolution'
import { crisisMinutes, durationLabel, isEndUnknown } from './ongoing'
import { intakeDate, medicationDates, migraineDates } from './migraineDays'
import { mergeCopies } from './duplicates'
import { mergeResolver, resolveRefs } from '../lib/catalogMerges'
import { migraineBars } from './statsOverview'
import { migraineToRemote, remoteToMigraine } from '../lib/pbSync'
import { pb } from '../lib/pocketbase'
import type { Migraine } from '../types/migraine'

const nausee = { id: 'n', nom: 'Nausée' }
const nez = { id: 'z', nom: 'Nez qui coule' }
const m = (over: Partial<Migraine> = {}): Migraine => ({
  id: 'a', date: '2026-12-14', heureDebut: '08:00', heureFin: '22:00', dateFin: '2026-12-15', medocs: [], intensite: 5, intensiteParDefaut: true,
  avortee: false, symptomes: [], zone: null, declencheurs: [], createdAt: '', updatedAt: '2026-12-15T22:00:00.000Z', ...over,
})
const at = (s: string) => new Date(`2026-12-${s}:00`)

describe('durée et moments', () => {
  it('compte une crise de deux jours', () => {
    expect(durationLabel(m())).toBe('1 jour et 14h')
    expect(momentsOf(m())).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(migraineDates(m())).toEqual(['2026-12-14', '2026-12-15'])
  })
  it('même heure un autre jour : la fin est connue', () => {
    const x = m({ heureFin: '08:00', dateFin: '2026-12-16' })
    expect(isEndUnknown(x)).toBe(false)
    expect(crisisMinutes(x)).toBe(2880)
  })
  it('ignore une date de fin qui ne suit pas le début', () => {
    expect(crisisMinutes(m({ dateFin: '2026-12-14' }))).toBe(14 * 60)
  })
  it('une crise d’une nuit ne change pas, une fin pile à 18 h n’entame pas le soir', () => {
    expect(momentsOf(m({ heureDebut: '22:00', heureFin: '05:00', dateFin: undefined }))).toEqual([3, 4])
    expect(momentsOf(m({ heureFin: '18:00', dateFin: undefined }))).toEqual([1, 2])
  })
  it('place les prises à leur vrai jour', () => {
    const p = { id: 'p', medocId: null, nom: 'x', heure: '09:00' }
    expect(intakeDate(m(), { ...p, jour: 1 })).toBe('2026-12-15')
    expect(medicationDates(m({ medocs: [p, { ...p, jour: 1 }] }))).toHaveLength(2)
    expect(intakeMinutes(m(), { ...p, jour: 1 })).toBe(1500)
  })
})

describe('noter pendant la crise', () => {
  const start = m({ heureFin: null, dateFin: undefined, intensite: 6, intensiteParDefaut: undefined, symptomes: [nausee, nez] })

  it('ce qui s’arrête s’arrête là, ce qui continue reste sur toute la crise', () => {
    const r = noteMoment(start, 3, { intensite: 8, symptomes: [nausee] }, at('14T20:00'))
    expect(r.evolution).toEqual({ intensites: { 1: 6, 3: 8 }, symptomes: { z: [1, 2] }, suivis: [3] })
    expect(r).toMatchObject({ intensite: 8, symptomes: [nausee, nez] })
  })
  it('un symptôme nouveau s’étend tant qu’il est toujours là', () => {
    const only = { ...start, symptomes: [nausee] }
    const a = { ...only, ...noteMoment(only, 3, { intensite: 7, symptomes: [nausee, nez] }, at('14T20:00')) }
    expect(a.evolution!.symptomes).toEqual({ z: [3] })
    expect(suggestionAt(a, 6)).toEqual({ intensite: 7, symptomes: ['n', 'z'] })
    const b = { ...a, ...noteMoment(a, 6, { intensite: 5, symptomes: [nausee, nez] }, at('15T14:00')) }
    expect(b.evolution!.symptomes).toEqual({ z: [3, 4, 5, 6] })
    const c = noteMoment(b, 7, { intensite: 3, symptomes: [nausee] }, at('15T20:00'))
    expect(c.evolution!.symptomes).toEqual({ z: [3, 4, 5, 6] })
    expect(c.intensite).toBe(7)
  })
  it('corriger un moment passé ne touche pas aux suivants', () => {
    const later = { ...start, ...noteMoment(start, 6, { intensite: 7, symptomes: [nausee, nez] }, at('15T14:00')) }
    const r = noteMoment(later, 3, { intensite: 4, symptomes: [nausee] }, at('15T14:00'))
    expect(r.evolution!.symptomes).toEqual({ z: [1, 2, 6] })
  })
  it('décocher au premier moment retire le symptôme', () => {
    const r = noteMoment(start, 1, { intensite: null, symptomes: [nausee] }, at('14T09:00'))
    expect(r).toMatchObject({ symptomes: [nausee], intensiteParDefaut: true })
  })
  it('compte les jours suivis d’une crise en cours', () => {
    const x = { ...start, ...noteMoment(start, 9, { intensite: 5, symptomes: [] }, at('16T08:00')) }
    expect(migraineDates(x)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16'])
    expect(isFollowed(x, at('16T20:00'))).toBe(true)
    expect(isFollowed(x, at('18T20:00'))).toBe(false)
    expect(isFollowed(start, at('16T20:00'))).toBe(false)
  })
})

describe('chiffres', () => {
  const x = m({ evolution: { intensites: { 1: 5, 3: 8, 5: 7 }, symptomes: {} }, intensite: 8, intensiteParDefaut: undefined })
  it('chaque jour a sa propre intensité', () => {
    expect([intensityOn(x, '2026-12-14'), intensityOn(x, '2026-12-15')]).toEqual([8, 7])
    expect(migraineBars([x], '30j', at('20T12:00')).filter((b) => b.crises).map((b) => b.value)).toEqual([8, 7])
  })
  it('un jour sans note n’invente rien', () => {
    expect(intensityOn({ ...x, evolution: { intensites: { 1: 5 }, symptomes: {} } }, '2026-12-15')).toBeNull()
  })
  it('écarte une note hors de la crise après correction de l’horaire', () => {
    expect(overallIntensity({ ...x, heureDebut: '08:00', heureFin: '17:00', dateFin: undefined }).intensite).toBe(5)
  })
  it('reconnaît un suivi ouvert sans rien ajouter', () => {
    expect(isTrivial(m({ evolution: { intensites: { 1: 5 }, symptomes: { n: [] } } }))).toBe(true)
    expect(isTrivial(x)).toBe(false)
  })
})

describe('le suivi survit au reste de l’appli', () => {
  const evolution = { intensites: { 1: 5 }, symptomes: { z: [1, 2], v: [3] } }
  it('fait l’aller-retour avec le serveur', () => {
    pb.authStore.save('x', { id: 'u' } as never)
    const back = remoteToMigraine(JSON.parse(JSON.stringify(migraineToRemote(m({ evolution })))))
    pb.authStore.clear()
    expect(back).toMatchObject({ dateFin: '2026-12-15', evolution })
    expect(back.autresDetails).toBeUndefined()
  })
  it('suit une fusion du catalogue', () => {
    const resolve = mergeResolver([{ type: 'symptome', from: 'v', to: 'z', nom: 'Nez qui coule' }] as never)
    const r = resolveRefs(m({ evolution, symptomes: [nez, { id: 'v', nom: 'Rhinite' }] }), resolve)
    expect(r.symptomes).toEqual([nez])
    expect(r.evolution!.symptomes).toEqual({ z: [1, 2, 3] })
  })
  it('est repris d’une copie, avec la date de fin', () => {
    const copy = m({ id: 'b', heureFin: null, dateFin: undefined, updatedAt: '2026-12-15T23:00:00.000Z' })
    expect(mergeCopies([m({ evolution }), copy])).toMatchObject({ id: 'b', heureFin: '22:00', dateFin: '2026-12-15', evolution })
  })
})
