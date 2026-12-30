<template>
  <div class="long-end">
    <div class="long-pills" role="radiogroup" aria-label="Durée de la crise">
      <button type="button" role="radio" class="pill-btn long-pill" :aria-checked="!model" :class="{ active: !model }" @click="model = undefined">Moins de 24 h</button>
      <button type="button" role="radio" class="pill-btn long-pill" :aria-checked="!!model" :class="{ active: model }" @click="model ??= suggested">Plus de 24 h</button>
    </div>
    <label v-if="model" class="long-date">
      <span>Terminée le</span>
      <DateField v-model="picked" :min="addDaysISO(start, 1)" :max="todayISO()" />
    </label>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import DateField from './DateField.vue'
import { addDaysISO, todayISO } from '../utils/date'

/** Date de fin d'une crise de plus de 24 h. Absente pour une crise ordinaire : rien à choisir. */
const model = defineModel<string | undefined>({ required: true })
defineProps<{ start: string; suggested: string }>()
const picked = computed({ get: () => model.value ?? '', set: (v: string) => { model.value = v } })
</script>

<style scoped>
.long-end {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.long-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.long-pill {
  min-height: 2.75rem;
}
.long-date {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.long-date :deep(.date-today-btn) {
  display: none;
}
</style>
