<template>
  <div ref="gridRef" class="intensity-grid" :class="{ compact }" role="radiogroup" :aria-label="label ?? 'Intensité de la douleur, de 1 à 10'">
    <button
      v-for="n in 10"
      :key="n"
      type="button"
      role="radio"
      class="intensity-btn"
      :class="{ active: model === n }"
      :aria-checked="model === n"
      :aria-label="`${n} sur 10, ${intensityLabel(n).toLowerCase()}`"
      :tabindex="n === (model ?? 1) ? 0 : -1"
      :style="{ '--level': intensityColor(n) }"
      @click="pick(model === n ? null : n)"
      @keydown="onKeydown($event, n)"
    >
      {{ n }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { intensityColor, intensityLabel } from '../../utils/intensity'

/** Null : pas notée. Un second appui sur la note choisie y revient. */
const model = defineModel<number | null>({ required: true })
defineProps<{ compact?: boolean; label?: string }>()
/** Choix à la souris ou au doigt, terminé : le clavier, lui, passe par chaque niveau. */
const emit = defineEmits<{ picked: [value: number | null] }>()
const gridRef = ref<HTMLElement | null>(null)

function pick(n: number | null) {
  model.value = n
  emit('picked', n)
}

function onKeydown(e: KeyboardEvent, n: number) {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  const next = Math.min(10, Math.max(1, n + step))
  model.value = next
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
.compact {
  gap: 0.4rem;
}
.compact .intensity-btn {
  min-height: 2.75rem;
  font-size: 1.05rem;
}
.intensity-btn.active {
  background: var(--level);
  border-color: var(--color-text);
  color: #1c1726;
  box-shadow: 0 0 0 2px var(--color-text);
}
</style>
