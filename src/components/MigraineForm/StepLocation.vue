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
      <!-- Tête vue de dos : la gauche du dessin est celle de la personne. -->
      <svg viewBox="0 0 64 64" class="zone-head" aria-hidden="true">
        <g class="zone-pain">
          <path v-if="z.value === 'gauche' || z.value === 'bilaterale'" d="M31 6C19 6 13 15 13 26c0 6 2 11 5 15h13Z" />
          <path v-if="z.value === 'droite' || z.value === 'bilaterale'" d="M33 6c12 0 18 9 18 20 0 6-2 11-5 15H33Z" />
          <path v-if="z.value === 'nuque'" d="M20 43c3 3 7 5 12 5s9-2 12-5v13H20Z" />
        </g>
        <path
          class="zone-line"
          d="M24 58V47c-7-4-11-12-11-21C13 15 20 6 32 6s19 9 19 20c0 9-4 17-11 21v11M13 24c-4-1-5 2-4 5s3 6 6 6M51 24c4-1 5 2 4 5s-3 6-6 6"
        />
      </svg>
      {{ z.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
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
.zone-line {
  fill: none;
  stroke: var(--color-muted);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.zone-pain {
  fill: color-mix(in srgb, var(--color-accent) 35%, transparent);
}
.zone-btn.active .zone-pain {
  fill: var(--color-accent);
}
.zone-btn.active .zone-line {
  stroke: var(--color-text);
}
</style>
