<template>
  <button
    type="button"
    class="soft-btn"
    :class="{ 'soft-btn--on': isSoft }"
    :aria-pressed="isSoft"
    :aria-label="label"
    :title="label"
    @click="settings.toggleSoftMode()"
  >
    <Moon :size="18" :fill="isSoft ? 'currentColor' : 'none'" />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Moon } from 'lucide-vue-next'
import { useSettingsStore } from '../stores/settings'

const settings = useSettingsStore()
const isSoft = computed(() => settings.resolvedTheme === 'migraine')
const label = computed(() =>
  isSoft.value ? 'Quitter le mode doux' : 'Mode doux : couleurs sombres et apaisées',
)
</script>

<style scoped>
.soft-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  flex-shrink: 0;
  border: none;
  border-radius: 0.4rem;
  background: none;
  color: var(--color-muted);
  cursor: pointer;
}
.soft-btn--on {
  color: var(--color-accent);
}
</style>
