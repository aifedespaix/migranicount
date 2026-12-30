<template>
  <section v-if="visible" class="sync-banner" role="status">
    <CloudOff :size="18" class="sync-banner-icon" aria-hidden="true" />
    <p class="sync-banner-text">
      <strong>{{ expired ? 'Session expirée' : 'Synchronisation incomplète' }}</strong>
      <span>{{
        expired
          ? "Tes migraines sont gardées ici, mais ne partent plus vers ton compte."
          : "Tes migraines sont gardées ici. Certaines ne sont pas encore sur ton compte."
      }}</span>
    </p>
    <button type="button" class="sync-banner-btn" :disabled="loading" @click="expired ? login() : syncNow()">
      {{ expired ? 'Se reconnecter' : 'Réessayer' }}
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { CloudOff } from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import { useLogin } from '../composables/useLogin'
import { useSync } from '../composables/useSync'
import { syncStatus } from '../lib/syncStatus'

const authStore = useAuthStore()
const { loading, login } = useLogin()
const { syncNow } = useSync()

const expired = computed(() => syncStatus.sessionExpired)
/** Hors ligne, rien à faire : l'envoi reprend seul. Le bandeau ne sort que s'il y a un geste utile. */
const visible = computed(() => authStore.isLoggedIn && (expired.value || syncStatus.phase === 'error'))
</script>

<style scoped>
.sync-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.75rem;
  background: color-mix(in srgb, var(--color-danger) 12%, var(--color-surface));
  border-bottom: 1px solid color-mix(in srgb, var(--color-danger) 45%, transparent);
  text-align: left;
}
.sync-banner-icon {
  color: var(--color-danger);
  flex-shrink: 0;
}
.sync-banner-text {
  flex: 1;
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.3;
  font-size: 0.8rem;
  color: var(--color-text);
}
.sync-banner-text strong {
  font-size: 0.9rem;
}
.sync-banner-btn {
  flex-shrink: 0;
  min-height: 2.75rem;
  padding: 0 0.9rem;
  border: none;
  border-radius: 1.5rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}
.sync-banner-btn:disabled {
  opacity: 0.6;
}
</style>
