<template>
  <div class="step">
    <div ref="gridRef" class="intensity-grid" role="radiogroup" aria-label="Intensité de la douleur, de 1 à 10">
      <button
        v-for="n in 10"
        :key="n"
        type="button"
        role="radio"
        class="intensity-btn"
        :class="{ active: selected === n }"
        :aria-checked="selected === n"
        :aria-label="`${n} sur 10, ${intensityLabel(n).toLowerCase()}`"
        :tabindex="n === (selected ?? 1) ? 0 : -1"
        :style="{ '--level': intensityColor(n) }"
        @click="selected === n ? clear() : choose(n)"
        @keydown="onKeydown($event, n)"
      >
        {{ n }}
      </button>
    </div>
    <div class="intensity-result" aria-live="polite">
      <template v-if="selected">
        <p class="intensity-value">{{ selected }}/10 · {{ intensityLabel(selected) }}</p>
        <p class="intensity-detail">{{ intensityHint(selected) }}</p>
      </template>
      <p v-else class="intensity-detail">Pas encore notée. Tu peux passer cette étape.</p>
    </div>
    <ActivityQuestion v-model="model.activitesArretees" class="intensity-activity" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { intensityColor, intensityHint, intensityLabel } from '../../utils/intensity'
import ActivityQuestion from '../ActivityQuestion.vue'
import type { MigraineDraft } from './draft'

const model = defineModel<MigraineDraft>({ required: true })
const gridRef = ref<HTMLElement | null>(null)

const selected = computed(() => (model.value.intensiteParDefaut ? null : model.value.intensite))

function choose(n: number) {
  model.value.intensite = n
  model.value.intensiteParDefaut = undefined
}

/** Second appui : retour à « pas encore notée ». */
function clear() {
  model.value.intensite = 5
  model.value.intensiteParDefaut = true
}

function onKeydown(e: KeyboardEvent, n: number) {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  const next = Math.min(10, Math.max(1, n + step))
  choose(next)
  gridRef.value?.querySelectorAll('button')[next - 1]?.focus()
}
</script>

<style scoped>
.intensity-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.6rem;
}
.intensity-btn {
  min-height: 4.25rem;
  border-radius: 0.75rem;
  border: 2px solid color-mix(in srgb, var(--level) 60%, transparent);
  background: color-mix(in srgb, var(--level) 12%, var(--color-surface));
  color: var(--color-text);
  font: inherit;
  font-size: 1.3rem;
  font-weight: 600;
  cursor: pointer;
}
.intensity-btn.active {
  background: var(--level);
  border-color: var(--color-text);
  color: #1c1726;
  box-shadow: 0 0 0 2px var(--color-text);
}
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
