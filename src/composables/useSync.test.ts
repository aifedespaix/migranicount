import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const authRecordId = 'user1'
let authValid = true

const tombstonesCol = { getFullList: vi.fn() }
const migrainesCol = { getFullList: vi.fn(), getList: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() }
const medocsCol = { getFullList: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() }
const prefsCol = { getFirstListItem: vi.fn(), create: vi.fn(), update: vi.fn() }

const usersCol = { authRefresh: vi.fn().mockResolvedValue({}) }

const collections: Record<string, unknown> = {
  users: usersCol,
  tombstones: tombstonesCol,
  migraines: migrainesCol,
  medocs_favoris: medocsCol,
  user_preferences: prefsCol,
}

vi.mock('../lib/pocketbase', () => ({
  pb: {
    get authStore() {
      return { isValid: authValid, record: { id: authRecordId } }
    },
    collection: (name: string) => collections[name],
  },
}))

import { useSync } from './useSync'
import { useMigrainesStore } from '../stores/migraines'
import { useUnseenStore } from '../stores/unseen'
import { syncStatus } from '../lib/syncStatus'
import { listMigraines, listSymptomesCustom, addSymptomeCustom } from '../storage/migraineRepository'

function remoteMigraine(localId: string) {
  return {
    id: `remote-${localId}`,
    localId,
    userId: authRecordId,
    date: '2026-01-01',
    heureDebut: '08:00',
    heureFin: null,
    medocs: [],
    intensite: 5,
    avortee: 'false',
    symptomes: [],
    zone: null,
    declencheurs: [],
    notes: null,
    localUpdatedAt: '2026-01-01T08:00:00.000Z',
    created: '2026-01-01T08:00:00.000Z',
  }
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  authValid = true
  syncStatus.phase = 'idle'
  syncStatus.lastSyncedAt = null
  vi.clearAllMocks()

  tombstonesCol.getFullList.mockRejectedValue(Object.assign(new Error('404: collection "tombstones" not found'), { status: 404 }))
  migrainesCol.getFullList.mockResolvedValue([remoteMigraine('m1')])
  medocsCol.getFullList.mockResolvedValue([])
  prefsCol.getFirstListItem.mockRejectedValue(Object.assign(new Error('404: not found'), { status: 404 }))
  prefsCol.create.mockResolvedValue({ id: 'prefs1' })
})

describe('useSync mergeOnLogin resilience', () => {
  it('still merges migraines/medocs/preferences and reports the failure when the tombstones step fails', async () => {
    const sync = useSync()

    await sync.mergeOnLogin()

    // The failing step must not block the others.
    expect(migrainesCol.getFullList).toHaveBeenCalledTimes(1)
    expect(medocsCol.getFullList).toHaveBeenCalledTimes(1)
    expect(prefsCol.getFirstListItem).toHaveBeenCalled()

    const merged = listMigraines()
    expect(merged.map((m) => m.id)).toContain('m1')
    expect(useMigrainesStore().migraines.map((m) => m.id)).toContain('m1')

    await sync.syncNow()
    expect(syncStatus.phase).toBe('error')
  })

  it('does not get stuck after a partial failure - a later merge can run again', async () => {
    const sync = useSync()
    await sync.mergeOnLogin()
    await sync.mergeOnLogin()

    expect(migrainesCol.getFullList).toHaveBeenCalledTimes(2)
  })
})

describe('useSync _mergePreferences integrity', () => {
  it('normalise et dédoublonne les symptômes distants hérités (strings, doublons par nom)', async () => {
    const local = addSymptomeCustom('Photophobie')
    prefsCol.getFirstListItem.mockResolvedValue({
      id: 'prefs1',
      userId: authRecordId,
      // Ancien format pré-refonte : strings brutes + doublon du même nom sous un autre id
      symptomesCustom: ['Photophobie', 'Osmophobie', '', { id: 'remote-1', nom: 'photophobie' }, { id: 'remote-2', nom: 'Nausée' }],
      declencheursFavoris: [],
      theme: 'auto',
      dyslexicFont: 'none',
    })
    prefsCol.update.mockResolvedValue({})

    await useSync().mergeOnLogin()

    const sympt = listSymptomesCustom()
    // Pas d'entrée vide/sans id, pas de doublon par nom, pas de copie d'un défaut ('Nausée')
    expect(sympt.every((s) => typeof s.id === 'string' && s.id && typeof s.nom === 'string' && s.nom)).toBe(true)
    expect(sympt.map((s) => s.nom.toLowerCase()).sort()).toEqual(['osmophobie', 'photophobie'])
    expect(sympt.find((s) => s.nom === 'Photophobie')?.id).toBe(local.id)
  })
})

describe('useSync nouveautés', () => {
  it('la première synchronisation d\'un appareil ne signale rien', async () => {
    await useSync().mergeOnLogin()
    expect(listMigraines()).toHaveLength(1)
    expect(useUnseenStore().count).toBe(0)
  })

  it('compte ensuite les crises arrivées d\'un autre appareil', async () => {
    syncStatus.lastSyncedAt = '2026-01-01T00:00:00.000Z'
    migrainesCol.getFullList.mockResolvedValue([remoteMigraine('m1'), remoteMigraine('m2')])
    await useSync().mergeOnLogin()
    expect(useUnseenStore().unseen).toEqual({ m1: 'added', m2: 'added' })
  })

  it('ne prend pas pour une nouveauté une crise saisie ici pendant la fusion', async () => {
    syncStatus.lastSyncedAt = '2026-01-01T00:00:00.000Z'
    migrainesCol.getFullList.mockResolvedValue([])
    medocsCol.getFullList.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5)) // les crises sont déjà fusionnées
      const { id: _id, createdAt: _c, updatedAt: _u, ...input } = { ...localInput }
      authValid = false // pas d'envoi : seul le décompte est testé
      useMigrainesStore().save(input)
      return []
    })
    await useSync().mergeOnLogin()
    expect(listMigraines()).toHaveLength(1)
    expect(useUnseenStore().count).toBe(0)
  })
})

const localInput = {
  id: '', createdAt: '', updatedAt: '', date: '2026-01-02', heureDebut: '09:00', heureFin: null, medocs: [],
  intensite: 4, avortee: false as const, symptomes: [], zone: null, declencheurs: [],
}

describe('useSync checkForChanges', () => {
  it('ne synchronise que si le serveur diffère de l\'appareil', async () => {
    const sync = useSync()
    await sync.mergeOnLogin()
    migrainesCol.getFullList.mockClear()
    syncStatus.phase = 'synced'

    migrainesCol.getList.mockResolvedValue({ totalItems: 1, items: [{ localUpdatedAt: '2026-01-01T08:00:00.000Z' }] })
    await sync.checkForChanges()
    expect(migrainesCol.getFullList).not.toHaveBeenCalled()

    migrainesCol.getList.mockResolvedValue({ totalItems: 1, items: [{ localUpdatedAt: '2026-01-01T09:00:00.000Z' }] })
    await sync.checkForChanges()
    expect(migrainesCol.getFullList).toHaveBeenCalledTimes(1)
  })
})

describe('détails d’une crise, à version égale', () => {
  it('reprend ceux du serveur si l’appareil a reçu la crise avant de les connaître', async () => {
    const sync = useSync()
    await sync.mergeOnLogin()
    expect(listMigraines()[0].activitesArretees).toBeUndefined()
    migrainesCol.getFullList.mockResolvedValue([{ ...remoteMigraine('m1'), details: { activitesArretees: true, dateFin: 'x' } }])
    await sync.mergeOnLogin()
    expect(listMigraines()[0]).toMatchObject({ activitesArretees: true, autresDetails: { dateFin: 'x' } })
  })

  it('envoie ceux de l’appareil quand la colonne vient d’être ajoutée, et seulement là', async () => {
    const sync = useSync()
    localStorage.setItem('migracount:schemaVersion', '6')
    localStorage.setItem('migracount:migraines', JSON.stringify([{
      ...remoteMigraine('m1'), id: 'm1', avortee: false, activitesArretees: true, updatedAt: '2026-01-01T08:00:00.000Z',
    }]))
    const getFirst = vi.fn().mockResolvedValue({ id: 'remote-m1', localUpdatedAt: '2026-01-01T08:00:00.000Z' })
    Object.assign(migrainesCol, { getFirstListItem: getFirst })
    await sync.mergeOnLogin()
    expect(migrainesCol.update).not.toHaveBeenCalled()
    migrainesCol.getFullList.mockResolvedValue([{ ...remoteMigraine('m1'), details: null }])
    await sync.mergeOnLogin()
    expect(migrainesCol.update).toHaveBeenCalledWith('remote-m1', expect.objectContaining({ details: { activitesArretees: true } }))
    expect(listMigraines()[0].activitesArretees).toBe(true)
  })
})
