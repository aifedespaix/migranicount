import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { useSync } from './useSync'

const loading = ref(false)

/** Connexion (ou reconnexion) Google, suivie d'une synchronisation complète. */
export function useLogin() {
  const authStore = useAuthStore()
  const toastStore = useToastStore()
  const { syncNow } = useSync()

  async function login(): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      await authStore.login()
    } catch (err) {
      console.error('Connexion échouée', err)
      toastStore.add({
        message: "La connexion n'a pas abouti. Tes migraines restent sur cet appareil. Réessaie.",
        type: 'danger',
      })
      return
    } finally {
      loading.value = false
    }
    await syncNow()
  }

  return { loading, login }
}
