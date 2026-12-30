import { defineStore } from 'pinia'
import type { RecordModel } from 'pocketbase'
import { computed, ref } from 'vue'
import { clearPrefsCache } from '../lib/pbSync'
import { pb } from '../lib/pocketbase'
import { resetSession } from '../lib/session'
import { useUnseenStore } from './unseen'
import { resetSyncStatus, syncStatus } from '../lib/syncStatus'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<RecordModel | null>(pb.authStore.record)
  const isLoggedIn = computed(() => user.value !== null)

  pb.authStore.onChange((_token, record) => {
    user.value = record as RecordModel | null
  })

  /** Lève une erreur si la connexion n'aboutit pas. */
  async function login(): Promise<void> {
    await pb.collection('users').authWithOAuth2({ provider: 'google' })
    resetSession()
    syncStatus.sessionExpired = false
  }

  function logout(): void {
    clearPrefsCache()
    resetSession()
    resetSyncStatus()
    useUnseenStore().clear()
    pb.authStore.clear()
  }

  return { user, isLoggedIn, login, logout }
})
