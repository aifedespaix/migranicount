<template>
  <section v-if="visible" class="update-banner" role="status">
    <p class="update-banner-text">
      <strong>Nouvelle version disponible</strong>
      <span>Tes migraines ne sont pas touchées.</span>
    </p>
    <button type="button" class="update-banner-btn" :disabled="updating" @click="installUpdate">
      {{ updating ? 'Mise à jour…' : 'Mettre à jour' }}
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { appUpdate, installUpdate } from '../lib/appUpdate'

const updating = computed(() => appUpdate.phase === 'updating')
const visible = computed(() => updating.value || appUpdate.phase === 'available')
</script>

<style scoped>
.update-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.75rem;
  background: color-mix(in srgb, var(--color-accent) 14%, var(--color-surface));
  border-bottom: 1px solid color-mix(in srgb, var(--color-accent) 45%, transparent);
  text-align: left;
}
.update-banner-text {
  flex: 1;
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.3;
  font-size: 0.8rem;
  color: var(--color-text);
}
.update-banner-text strong {
  font-size: 0.9rem;
}
.update-banner-btn {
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
.update-banner-btn:disabled {
  opacity: 0.6;
}
</style>
