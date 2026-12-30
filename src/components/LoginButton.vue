<template>
  <button type="button" class="login-btn" :disabled="loading" title="Se connecter avec Google" @click="login">
    <Loader2 v-if="loading" :size="16" class="spin" aria-hidden="true" />
    <LogIn v-else :size="16" aria-hidden="true" />
    <slot>Se connecter</slot>
  </button>
</template>

<script setup lang="ts">
import { Loader2, LogIn } from 'lucide-vue-next'
import { useLogin } from '../composables/useLogin'

const { loading, login } = useLogin()
</script>

<style scoped>
.login-btn {
  min-height: 2.75rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  border: 1px solid var(--color-accent);
  border-radius: 0.6rem;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.login-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-accent) 10%, transparent);
}
.login-btn:disabled {
  opacity: 0.6;
  cursor: default;
}
.spin {
  animation: login-spin 1s linear infinite;
}
@keyframes login-spin {
  to { transform: rotate(360deg); }
}
</style>
