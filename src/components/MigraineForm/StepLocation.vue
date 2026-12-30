<template>
  <div class="zone-grid" role="group" aria-label="Zone de la douleur">
    <button
      v-for="z in zones"
      :key="z.value"
      type="button"
      class="zone-btn"
      :class="{ active: model.zone === z.value }"
      :aria-pressed="model.zone === z.value"
      @click="model.zone = model.zone === z.value ? null : z.value"
    >
      <ZoneHead :zone="z.value" :active="model.zone === z.value" class="zone-head" />
      {{ z.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import ZoneHead from './ZoneHead.vue'
import type { MigraineDraft } from './draft'

const model = defineModel<MigraineDraft>({ required: true })

const zones = [
  { value: 'gauche', label: 'Gauche' },
  { value: 'droite', label: 'Droite' },
  { value: 'bilaterale', label: 'Bilatérale' },
  { value: 'nuque', label: 'Nuque' },
] as const
</script>

<style scoped>
.zone-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
.zone-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 0.5rem;
  border: 2px solid color-mix(in srgb, var(--color-muted) 35%, transparent);
  border-radius: 0.9rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.zone-btn.active {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 14%, var(--color-surface));
}
.zone-head {
  width: 5rem;
  height: 5rem;
}
</style>
