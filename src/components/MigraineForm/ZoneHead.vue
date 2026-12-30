<template>
  <!-- Tête vue de dos : la gauche du dessin est celle de la personne. -->
  <svg viewBox="0 0 64 64" class="head" :class="{ 'head--active': active }" aria-hidden="true">
    <g class="head-pain">
      <path v-if="zone === 'gauche' || zone === 'bilaterale'" d="M31 6C19 6 13 15 13 26c0 6 2 11 5 15h13Z" />
      <path v-if="zone === 'droite' || zone === 'bilaterale'" d="M33 6c12 0 18 9 18 20 0 6-2 11-5 15H33Z" />
      <path v-if="zone === 'nuque'" d="M20 43c3 3 7 5 12 5s9-2 12-5v13H20Z" />
    </g>
    <path
      class="head-line"
      d="M24 58V47c-7-4-11-12-11-21C13 15 20 6 32 6s19 9 19 20c0 9-4 17-11 21v11M13 24c-4-1-5 2-4 5s3 6 6 6M51 24c4-1 5 2 4 5s-3 6-6 6"
    />
  </svg>
</template>

<script setup lang="ts">
import type { Migraine } from '../../types/migraine'

defineProps<{ zone: Migraine['zone']; active?: boolean }>()
</script>

<style scoped>
.head-line {
  fill: none;
  stroke: var(--color-muted);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.head-pain {
  fill: color-mix(in srgb, var(--color-accent) 35%, transparent);
}
.head--active .head-pain {
  fill: var(--color-accent);
}
.head--active .head-line {
  stroke: var(--color-text);
}
</style>
