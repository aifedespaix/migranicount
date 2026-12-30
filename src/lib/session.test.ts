import { describe, it, expect, beforeEach, vi } from 'vitest'

const authRefresh = vi.fn()
const authStore = {
  token: 'ok' as string,
  record: { id: 'u1' } as { id: string } | null,
  get isValid() { return this.token !== '' },
  save(token: string, record: { id: string } | null) { this.token = token; this.record = record },
}
vi.mock('./pocketbase', () => ({ pb: { get authStore() { return authStore }, collection: () => ({ authRefresh }) } }))

import { ensureSession, resetSession } from './session'
import { syncStatus } from './syncStatus'

beforeEach(() => {
  vi.resetAllMocks()
  resetSession()
  authStore.save('ok', { id: 'u1' })
  syncStatus.sessionExpired = false
})

describe('ensureSession', () => {
  it('prolonge la session une seule fois par période', async () => {
    authRefresh.mockResolvedValue({})
    expect(await ensureSession()).toBe(true)
    expect(await ensureSession()).toBe(true)
    expect(authRefresh).toHaveBeenCalledTimes(1)
  })

  it('signale une session expirée en gardant le compte', async () => {
    authStore.save('', { id: 'u1' })
    expect(await ensureSession()).toBe(false)
    expect(syncStatus.sessionExpired).toBe(true)
    expect(authStore.record).toEqual({ id: 'u1' })
  })

  it('signale une session refusée par le serveur', async () => {
    authRefresh.mockRejectedValue(Object.assign(new Error('401'), { status: 401 }))
    expect(await ensureSession()).toBe(false)
    expect(syncStatus.sessionExpired).toBe(true)
  })

  it('une panne réseau ne déconnecte pas', async () => {
    authRefresh.mockRejectedValue(Object.assign(new Error('réseau'), { status: 0 }))
    await expect(ensureSession()).rejects.toThrow()
    expect(syncStatus.sessionExpired).toBe(false)
    expect(authStore.isValid).toBe(true)
  })
})
