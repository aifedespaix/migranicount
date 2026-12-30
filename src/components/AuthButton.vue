<template>
  <div ref="wrapperRef" class="auth-wrapper">
    <!-- Non connecté -->
    <button
      v-if="!authStore.isLoggedIn"
      type="button"
      class="auth-login-btn"
      :disabled="loading"
      title="Se connecter avec Google"
      :aria-label="'Se connecter avec Google'"
      @click="login"
    >
      <Loader2 v-if="loading" :size="14" class="spin" />
      <LogIn v-else :size="14" />
      Se connecter
    </button>

    <!-- Connecté -->
    <div v-else class="auth-connected">
      <button
        type="button"
        class="user-avatar-btn"
        :title="displayName"
        :aria-label="`Compte : ${displayName}. ${label}`"
        @click="toggleMenu"
      >
        {{ initial }}
        <span v-if="tone === 'warning'" class="user-avatar-alert" aria-hidden="true"></span>
      </button>
      <div v-if="showMenu" class="auth-dropdown" role="menu">
        <span class="auth-dropdown-name">{{ displayName }}</span>
        <span class="auth-dropdown-sync">{{ label }}</span>
        <button v-if="expired" type="button" class="auth-dropdown-btn" role="menuitem" @click="reconnect">
          Se reconnecter
        </button>
        <button type="button" class="auth-dropdown-btn" role="menuitem" @click="navigateToProfil">
          Mon profil
        </button>
        <button type="button" class="auth-dropdown-btn" role="menuitem" @click="openLogoutDialog">
          Se déconnecter
        </button>
      </div>
    </div>
  </div>
  <ConfirmDialog
    v-if="showLogoutDialog"
    title="Se déconnecter"
    message="Tes données restent sur cet appareil, mais elles ne seront plus synchronisées."
    confirm-label="Se déconnecter"
    cancel-label="Annuler"
    @confirm="confirmLogout"
    @cancel="showLogoutDialog = false"
    @dismiss="showLogoutDialog = false"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { useRouter } from 'vue-router'
import { LogIn, Loader2 } from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import { useSync } from '../composables/useSync'
import { useLogin } from '../composables/useLogin'
import { useSyncLabel } from '../composables/useSyncLabel'
import { syncStatus } from '../lib/syncStatus'
import ConfirmDialog from './ConfirmDialog.vue'

const authStore = useAuthStore()
const sync = useSync()
const router = useRouter()

const { loading, login } = useLogin()
const { tone, label } = useSyncLabel()
const expired = computed(() => syncStatus.sessionExpired)
const showMenu = ref(false)
const showLogoutDialog = ref(false)
const wrapperRef = ref<HTMLElement | null>(null)

onClickOutside(wrapperRef, () => {
  showMenu.value = false
})

const displayName = computed(() => {
  const u = authStore.user
  if (!u) return ''
  return (u['name'] as string) || (u['email'] as string) || 'Utilisateur'
})

const initial = computed(() =>
  (displayName.value || '?').charAt(0).toUpperCase()
)

function reconnect() {
  showMenu.value = false
  void login()
}

function openLogoutDialog() {
  showMenu.value = false
  showLogoutDialog.value = true
}

function confirmLogout() {
  showLogoutDialog.value = false
  sync.stopRealtimeSync()
  authStore.logout()
}

function navigateToProfil() {
  showMenu.value = false
  router.push({ name: 'profil' })
}

function toggleMenu() {
  showMenu.value = !showMenu.value
}
</script>

<style scoped>
.auth-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.auth-connected {
  position: relative;
}

.user-avatar-alert {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--color-danger);
  border: 2px solid var(--color-surface);
}

.auth-dropdown-sync {
  max-width: 14rem;
  padding: 0.5rem 0.75rem;
  font-size: 0.78rem;
  line-height: 1.3;
  color: var(--color-text);
}

.user-avatar-btn {
  position: relative;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.15s;
}

.user-avatar-btn:hover {
  opacity: 0.85;
}

.auth-dropdown {
  position: absolute;
  top: calc(100% + 0.5rem);
  right: 0;
  min-width: 160px;
  background: var(--color-surface);
  border: 1px solid var(--color-muted);
  border-radius: 0.5rem;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  padding: 0.25rem 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
}

.auth-dropdown-name {
  padding: 0.5rem 0.75rem;
  font-size: 0.8rem;
  color: var(--color-muted);
  border-bottom: 1px solid var(--color-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.auth-dropdown-btn {
  background: none;
  border: none;
  color: var(--color-text);
  padding: 0.5rem 0.75rem;
  text-align: left;
  cursor: pointer;
  font-size: 0.875rem;
  width: 100%;
}

.auth-dropdown-btn:hover {
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}

.auth-login-btn {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border: none;
  border-radius: 0.5rem;
  padding: 0.4rem 0.85rem;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  transition: opacity 0.15s;
  white-space: nowrap;
}
.auth-login-btn:hover:not(:disabled) {
  opacity: 0.85;
}
.auth-login-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
