<template>
  <div class="strip" role="group" :aria-label="label">
    <div v-for="g in days" :key="g.day" class="strip-day" :style="{ '--n': g.moments.length }">
      <span class="strip-date">{{ dayLabel(date, g.day, g.moments.length < 2 ? 'short' : 'long') }}</span>
      <div class="strip-cells">
        <button
          v-for="k in g.moments"
          :key="k"
          type="button"
          class="strip-cell"
          :class="{ on: selected?.includes(k), current: current === k, rated: values?.[k] !== undefined }"
          :aria-pressed="selected ? selected.includes(k) : current === k"
          :aria-label="cellLabel(k)"
          @click="$emit('pick', k)"
        >
          <span class="strip-box" :style="values?.[k] === undefined ? undefined : { background: intensityColor(values[k]) }">
            <template v-if="values">{{ values[k] ?? '+' }}</template>
            <Check v-else-if="selected?.includes(k)" :size="16" />
          </span>
          <span class="strip-moment">{{ shortMoment(k) }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import { dayLabel, groupByDay, momentLabel, shortMoment } from '../../utils/evolution'
import { intensityColor } from '../../utils/intensity'

const props = defineProps<{
  /** Date de début de la crise. */
  date: string
  moments: number[]
  label: string
  /** Intensité par moment. Sinon, les cases se cochent. */
  values?: Record<string, number>
  selected?: number[]
  /** Moment en cours de modification. */
  current?: number | null
}>()
defineEmits<{ pick: [moment: number] }>()

const days = computed(() => groupByDay(props.moments))

function cellLabel(k: number): string {
  const value = props.values?.[k]
  const state = props.values ? (value === undefined ? ', pas notée' : `, ${value} sur 10`) : ''
  return `${momentLabel(props.date, k)}${state}`
}
</script>

<style scoped>
/* Une crise longue passe à la ligne par jour : rien à faire défiler de côté, ce geste change d'étape. */
.strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 0.5rem;
}
.strip-day {
  flex: var(--n) 0 calc(var(--n) * 2.05rem);
  max-width: calc(var(--n) * 4rem);
  min-width: 0;
}
.strip-date {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.8rem;
  color: var(--color-muted);
  white-space: nowrap;
}
.strip-cells {
  display: flex;
  gap: 0.2rem;
}
.strip-cell {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  cursor: pointer;
}
.strip-box {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2.6rem;
  box-sizing: border-box;
  border: 1.5px solid color-mix(in srgb, var(--color-muted) 45%, transparent);
  border-radius: 0.5rem;
  background: var(--color-surface);
  color: var(--color-muted);
  font-weight: 700;
}
.on .strip-box {
  border-color: var(--color-accent);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}
.rated .strip-box {
  border-color: transparent;
  color: #1c1726;
}
.current .strip-box {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 2px var(--color-accent);
}
.strip-moment {
  font-size: 0.68rem;
  color: var(--color-muted);
  text-align: center;
  white-space: nowrap;
}
[data-theme='migraine'] .rated .strip-box {
  filter: saturate(0.45) brightness(0.85);
}
</style>
