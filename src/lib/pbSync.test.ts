import { describe, it, expect, beforeEach, vi } from 'vitest'

const col = {
  getFirstListItem: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
}
const batchSend = vi.fn()
const batchCol = { create: vi.fn(), delete: vi.fn() }

vi.mock('./pocketbase', () => ({
  pb: {
    authStore: { isValid: true, record: { id: 'u1' } },
    collection: () => col,
    createBatch: () => ({ collection: () => batchCol, send: batchSend }),
  },
}))

import { pushMigraine, deleteMigraineAndTombstoneAtomic, pushTombstone, migraineToRemote, remoteToMigraine } from './pbSync'
import type { Migraine } from '../types/migraine'

const pbError = (status: number, code?: string) =>
  Object.assign(new Error(String(status)), { status, response: { data: code ? { entityId: { code } } : {} } })

const migraine: Migraine = {
  id: 'm1', date: '2026-10-01', heureDebut: '08:00', heureFin: null, medocs: [], intensite: 5,
  avortee: false, symptomes: [], zone: null, declencheurs: [], createdAt: '', updatedAt: '2026-10-01T10:00:00.000Z',
}
const tombstone = { entityType: 'migraine' as const, entityId: 'm1', deletedAt: '2026-10-02T10:00:00.000Z' }

beforeEach(() => {
  vi.resetAllMocks()
})

describe('pushMigraine', () => {
  it("crée la crise si le serveur ne l'a pas", async () => {
    col.getFirstListItem.mockRejectedValue(pbError(404))
    await pushMigraine(migraine)
    expect(col.create).toHaveBeenCalledTimes(1)
  })

  it('une panne réseau remonte, au lieu de passer pour une absence', async () => {
    col.getFirstListItem.mockRejectedValue(pbError(0))
    await expect(pushMigraine(migraine)).rejects.toThrow()
    expect(col.create).not.toHaveBeenCalled()
  })

  it("n'écrase pas une version plus récente", async () => {
    col.getFirstListItem.mockResolvedValue({ id: 'r1', localUpdatedAt: '2026-10-01T11:00:00.000Z' })
    await pushMigraine(migraine)
    expect(col.update).not.toHaveBeenCalled()
  })
})

describe('suppressions', () => {
  it('aboutit même si le serveur refuse les batchs', async () => {
    col.getFirstListItem.mockResolvedValueOnce({ id: 'r1' }).mockRejectedValueOnce(pbError(404))
    batchSend.mockRejectedValue(pbError(403))
    await deleteMigraineAndTombstoneAtomic('m1', tombstone)
    expect(col.create).toHaveBeenCalledWith(expect.objectContaining({ entityId: 'm1' }))
    expect(col.delete).toHaveBeenCalledWith('r1')
  })

  it('un tombstone non enregistré remonte une erreur', async () => {
    col.create.mockRejectedValue(pbError(500))
    await expect(pushTombstone(tombstone)).rejects.toThrow()
  })

  it('un tombstone déjà présent est accepté', async () => {
    col.create.mockRejectedValue(pbError(400, 'validation_not_unique'))
    col.getFirstListItem.mockResolvedValue({ id: 't1', deletedAt: tombstone.deletedAt })
    await expect(pushTombstone(tombstone)).resolves.toBeUndefined()
  })
})

describe('details', () => {
  const remote = (over: Record<string, unknown>) => ({ ...migraineToRemote(migraine), ...over })

  it('fait l’aller-retour, clés inconnues de cette version comprises', () => {
    const m = { ...migraine, intensiteParDefaut: true, activitesArretees: false, autresDetails: { dateFin: '2026-10-03' } }
    const back = remoteToMigraine(migraineToRemote(m))
    expect(back).toMatchObject({ intensiteParDefaut: true, activitesArretees: false, autresDetails: { dateFin: '2026-10-03' } })
  })
  it('garde les détails de l’appareil quand le serveur n’en a pas', () => {
    const local = { ...migraine, activitesArretees: true }
    expect(remoteToMigraine(remote({ details: undefined }), local).activitesArretees).toBe(true)
    expect(remoteToMigraine(remote({ details: null }), local).activitesArretees).toBe(true)
  })
  it('une réponse retirée ailleurs est retirée ici', () => {
    const local = { ...migraine, activitesArretees: true }
    expect(remoteToMigraine(remote({ details: {} }), local).activitesArretees).toBeUndefined()
  })
})
