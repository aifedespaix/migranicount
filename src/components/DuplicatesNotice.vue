<template>
  <div v-if="count > 0" class="dup-notice" role="status">
    <span class="dup-text">
      <slot>{{ plural(count, 'crise semble enregistrée', 'crises semblent enregistrées') }} plusieurs fois.</slot>
    </span>
    <button type="button" class="dup-btn" @click="$emit('open')">Comparer</button>
  </div>
</template>

<script setup lang="ts">
import { plural } from '../utils/text'

defineProps<{ count: number }>()
defineEmits<{ open: [] }>()
</script>

<style scoped>
.dup-notice {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.35rem 0.75rem;
  border-radius: 0.6rem;
  background: color-mix(in srgb, var(--color-info) 12%, var(--color-surface));
  font-size: 0.88rem;
  text-align: left;
}
.dup-text {
  flex: 1;
}
.dup-btn {
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 1px solid var(--color-info);
  border-radius: 1.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
</style>
