<template>
  <section v-if="visible" class="update-banner" role="status">
    <Loader2 v-if="updating" :size="20" class="update-banner-icon spin" aria-hidden="true" />
    <Sparkles v-else :size="20" class="update-banner-icon" aria-hidden="true" />
    <p class="update-banner-text">
      <strong>{{ title }}</strong>
      <span>{{ detail }}</span>
    </p>
    <template v-if="!updating">
      <button type="button" class="update-banner-btn" @click="installUpdate">
        {{ failed ? 'Réessayer' : 'Mettre à jour' }}
      </button>
      <button type="button" class="update-banner-later" aria-label="Plus tard" title="Plus tard" @click="snoozeUpdate">
        <X :size="18" aria-hidden="true" />
      </button>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Loader2, Sparkles, X } from 'lucide-vue-next'
import { appUpdate, installUpdate, snoozeUpdate } from '../lib/appUpdate'

const updating = computed(() => appUpdate.phase === 'updating')
const failed = computed(() => appUpdate.phase === 'failed')
const visible = computed(() => updating.value || ((failed.value || appUpdate.phase === 'available') && !appUpdate.snoozed))

const title = computed(() =>
  updating.value ? 'Mise à jour en cours…' : failed.value ? 'Mise à jour non aboutie' : 'Nouvelle version disponible',
)
const detail = computed(() =>
  updating.value
    ? "L'appli va se rouvrir toute seule."
    : failed.value
      ? 'Vérifie ta connexion.'
      : 'Tes migraines sont conservées.',
)
</script>

<style scoped>
.update-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.75rem;
  padding: 0.5rem 0.25rem 0.5rem 0.75rem;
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
.update-banner-icon {
  flex-shrink: 0;
  color: var(--color-accent);
}
.update-banner-later {
  flex-shrink: 0;
  min-width: 2.75rem;
  min-height: 2.75rem;
  margin-left: -0.4rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  color: var(--color-muted);
  cursor: pointer;
}
.spin {
  animation: update-spin 1s linear infinite;
}
@keyframes update-spin {
  to { transform: rotate(360deg); }
}
</style>
