<template>
  <div class="step">
    <IntensityPicker v-model="selected" />
    <div class="intensity-result" aria-live="polite">
      <template v-if="selected">
        <p class="intensity-value">{{ selected }}/10 · {{ intensityLabel(selected) }}</p>
        <p class="intensity-detail">{{ intensityHint(selected) }}</p>
      </template>
      <p v-else class="intensity-detail">Pas encore notée. Tu peux passer cette étape.</p>
    </div>
    <EvolveLink :crisis="model" @evolve="$emit('evolve')" />
    <ActivityQuestion v-model="model.activitesArretees" class="intensity-activity" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { intensityHint, intensityLabel } from '../../utils/intensity'
import ActivityQuestion from '../ActivityQuestion.vue'
import EvolveLink from './EvolveLink.vue'
import IntensityPicker from './IntensityPicker.vue'
import type { MigraineDraft } from './draft'

defineEmits<{ evolve: [] }>()
const model = defineModel<MigraineDraft>({ required: true })

const selected = computed<number | null>({
  get: () => (model.value.intensiteParDefaut ? null : model.value.intensite),
  set: (n) => {
    model.value.intensite = n ?? 5
    model.value.intensiteParDefaut = n === null ? true : undefined
  },
})
</script>

<style scoped>
.intensity-activity {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
}
.intensity-result {
  margin-top: 1.5rem;
  text-align: center;
}
.intensity-value {
  margin: 0 0 0.2rem;
  font-size: 1.2rem;
  font-weight: 600;
}
.intensity-detail {
  margin: 0;
  font-size: 0.95rem;
  color: var(--color-muted);
}
</style>
