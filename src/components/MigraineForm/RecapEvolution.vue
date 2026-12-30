<template>
  <button type="button" class="recap-card evo-recap" :aria-label="`Modifier l’évolution : ${summary}`" @click="$emit('go')">
    <span class="card-head">
      <TrendingUp :size="16" class="card-icon" />
      <span class="card-label">Évolution</span>
      <Pencil :size="15" class="card-edit" />
    </span>
    <span class="evo-table" aria-hidden="true">
      <span class="evo-row">
        <span class="evo-label">Intensité</span>
        <span class="evo-cells">
          <span v-for="c in columns" :key="c[0]" class="evo-cell" :class="{ 'day-start': startsDay(c) }" :style="cellStyle(c)">{{ level(c) ?? '' }}</span>
        </span>
      </span>
      <span v-for="s in crisis.symptomes" :key="s.id" class="evo-row">
        <span class="evo-label">{{ s.nom }}</span>
        <span class="evo-cells">
          <span v-for="c in columns" :key="c[0]" class="evo-cell" :class="{ on: present(s.id, c), 'day-start': startsDay(c) }"></span>
        </span>
      </span>
      <span class="evo-row evo-axis">
        <span class="evo-label"></span>
        <span class="evo-cells">
          <span v-for="g in axis" :key="g.day" :style="{ flex: g.span }">{{ g.label }}</span>
        </span>
      </span>
    </span>
    <span v-if="worst" class="evo-worst"><strong>Au pire : {{ worst.value }}, {{ intensityLabel(worst.value) }}</strong> {{ momentLabel(crisis.date, worst.moment) }}</span>
    <span v-else class="evo-worst">Intensité pas encore notée</span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Pencil, TrendingUp } from 'lucide-vue-next'
import { dayLabel, evolutionOf, groupByDay, limitedTo, momentLabel, momentsOf } from '../../utils/evolution'
import { intensityColor, intensityLabel } from '../../utils/intensity'
import type { MigraineDraft } from './draft'

const props = defineProps<{ crisis: MigraineDraft }>()
defineEmits<{ go: [] }>()

const MAX_COLUMNS = 13
const MAX_DAY_LABELS = 5
const evolution = computed(() => evolutionOf(props.crisis))
const moments = computed(() => momentsOf(props.crisis))
const days = computed(() => groupByDay(moments.value))
/** Une colonne par moment, ou par jour quand la crise est trop longue pour l'écran. */
const byDay = computed(() => moments.value.length > MAX_COLUMNS)
const columns = computed(() => (byDay.value ? days.value.map((g) => g.moments) : moments.value.map((k) => [k])))
const axis = computed(() => {
  const every = Math.ceil(days.value.length / MAX_DAY_LABELS)
  return days.value.map((g, i) => ({
    day: g.day,
    span: byDay.value ? 1 : g.moments.length,
    label: i % every ? '' : byDay.value ? dayLabel(props.crisis.date, g.day, 'short').replace(/^\D+/, '') : dayLabel(props.crisis.date, g.day, 'short').toLowerCase(),
  }))
})

const startsDay = (c: number[]) => !byDay.value && c[0] % 4 === 0 && c[0] !== moments.value[0]
function level(c: number[]): number | null {
  const values = c.flatMap((k) => evolution.value.intensites[k] ?? [])
  return values.length ? Math.max(...values) : null
}
function cellStyle(c: number[]) {
  const n = level(c)
  return n === null ? undefined : { background: intensityColor(n) }
}
function present(id: string, c: number[]): boolean {
  const limits = limitedTo(evolution.value, id)
  return !limits || c.some((k) => limits.includes(k))
}
const worst = computed(() =>
  moments.value
    .flatMap((k) => (evolution.value.intensites[k] === undefined ? [] : [{ moment: k, value: evolution.value.intensites[k] }]))
    .reduce<{ moment: number; value: number } | null>((max, x) => (!max || x.value > max.value ? x : max), null),
)

const summary = computed(() => {
  const parts = worst.value ? [`au pire ${worst.value.value} sur 10, ${momentLabel(props.crisis.date, worst.value.moment)}`] : ['intensité pas notée']
  for (const s of props.crisis.symptomes) {
    const limits = limitedTo(evolution.value, s.id)
    parts.push(`${s.nom} ${limits ? limits.map((k) => momentLabel(props.crisis.date, k)).join(', ') : 'toute la crise'}`)
  }
  return parts.join(' ; ')
})
</script>

<style scoped>
.card-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}
.card-icon {
  color: var(--color-accent);
}
.card-label {
  font-size: 0.85rem;
  color: var(--color-muted);
}
.card-edit {
  margin-left: auto;
  color: var(--color-muted);
}
.evo-table {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.evo-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.evo-label {
  flex: 0 0 5.75rem;
  font-size: 0.85rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.evo-cells {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 0.15rem;
}
.evo-cell {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 1.5rem;
  border-radius: 0.3rem;
  background: color-mix(in srgb, var(--color-muted) 14%, transparent);
  color: #1c1726;
  font-size: 0.8rem;
  font-weight: 700;
}
.evo-cell.on {
  background: var(--color-accent);
}
.day-start {
  margin-left: 0.25rem;
}
.evo-axis {
  font-size: 0.75rem;
  color: var(--color-muted);
}
.evo-axis .evo-cells > span {
  min-width: 0;
  text-align: center;
  white-space: nowrap;
}
.evo-worst {
  font-size: 0.85rem;
  color: var(--color-muted);
}
.evo-worst strong {
  color: var(--color-text);
}
</style>
