<template>
  <select v-model="model" class="day-select" :aria-label="label">
    <option v-for="d in days" :key="d" :value="d">{{ dayLabel(date, d, 'short') }}</option>
  </select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { dayLabel } from '../../utils/evolution'

/** Jours écoulés depuis le début de la crise. */
const model = defineModel<number>({ required: true })
const props = defineProps<{ date: string; last: number; label: string }>()
const days = computed(() => Array.from({ length: props.last + 1 }, (_, i) => i))
</script>

<style scoped>
.day-select {
  min-height: 2.4rem;
  padding: 0 0.6rem;
  border: 1px solid var(--color-muted);
  border-radius: 0.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 1rem;
}
</style>
