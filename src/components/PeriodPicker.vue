<template>
  <div class="range" :class="{ sticky }" role="radiogroup" :aria-label="label">
    <label v-for="o in options" :key="o.value" :class="{ active: model === o.value }">
      <input v-model="model" type="radio" :name="name" :value="o.value" />{{ o.label }}
    </label>
  </div>
  <div v-if="model === 'date'" class="from">
    <span>Depuis le</span>
    <DateField v-model="from" :max="todayISO()" hide-today />
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import { todayISO } from '../utils/date'
import DateField from './DateField.vue'

// Le choix 'date' ouvre une date de début ; la fin est toujours aujourd'hui.
defineProps<{ options: { value: T; label: string }[]; name: string; label: string; sticky?: boolean }>()
const model = defineModel<T>({ required: true })
const from = defineModel<string>('from', { required: true })
</script>

<style scoped>
.range {
  flex-shrink: 0;
  display: flex;
  width: 100%;
  max-width: 30rem;
  box-sizing: border-box;
  padding: 0.2rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-muted) 16%, var(--color-bg));
}
.sticky { position: sticky; top: 0; z-index: 1; }
label {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  padding: 0 0.25rem;
  border-radius: 0.6rem;
  font-size: 0.9rem;
  white-space: nowrap;
  color: var(--color-muted);
  cursor: pointer;
}
label.active { background: var(--color-surface); color: var(--color-text); font-weight: 600; }
label:has(:focus-visible) { outline: 2px solid var(--color-accent); }
input[type='radio'] { position: absolute; opacity: 0; pointer-events: none; }
.from { display: flex; align-items: center; gap: 0.6rem; font-size: 0.9rem; }
.from :deep(.date-field-input) { min-height: 2.75rem; box-sizing: border-box; font-size: 1rem; }
</style>
