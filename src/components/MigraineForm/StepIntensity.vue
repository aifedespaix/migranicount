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
        @click="choose(n)"
        @keydown="onKeydown($event, n)"
      >
        {{ n }}
      </button>
    </div>
    <p class="intensity-value" aria-live="polite">
      <template v-if="selected">{{ selected }}/10 · {{ intensityLabel(selected) }}</template>
      <span v-else class="intensity-none">Pas encore notée. Tu peux passer cette étape.</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { intensityColor, intensityLabel } from '../../utils/intensity'
import type { MigraineDraft } from './draft'

const model = defineModel<MigraineDraft>({ required: true })
const gridRef = ref<HTMLElement | null>(null)

const selected = computed(() => (model.value.intensiteParDefaut ? null : model.value.intensite))

function choose(n: number) {
  model.value.intensite = n
  model.value.intensiteParDefaut = undefined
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
  min-height: 3.5rem;
  border-radius: 0.75rem;
  border: 2px solid color-mix(in srgb, var(--level) 60%, transparent);
  background: color-mix(in srgb, var(--level) 12%, var(--color-surface));
  color: var(--color-text);
  font: inherit;
  font-size: 1.15rem;
  font-weight: 600;
  cursor: pointer;
}
.intensity-btn.active {
  background: var(--level);
  border-color: var(--color-text);
  color: #1c1726;
  box-shadow: 0 0 0 2px var(--color-text);
}
.intensity-value {
  margin-top: 1.25rem;
  font-size: 1.1rem;
  font-weight: 600;
  text-align: center;
}
.intensity-none {
  font-size: 0.9rem;
  font-weight: 400;
  color: var(--color-muted);
}
</style>
