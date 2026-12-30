<template>
  <AppSheet title="Filtrer les crises" side @close="$emit('close')">
    <section class="block">
      <h3>Période</h3>
      <div class="pill-group" role="group" aria-label="Période">
        <button
          v-for="p in PERIODES"
          :key="p.value"
          type="button"
          class="pill-btn"
          :class="{ active: filters.periode === p.value }"
          :aria-pressed="filters.periode === p.value"
          @click="filters.periode = p.value"
        >{{ p.label }}</button>
      </div>
      <div v-if="filters.periode === 'dates'" class="dates">
        <div class="date-row"><span>Du</span><DateField v-model="filters.dateFrom" /></div>
        <div class="date-row"><span>Au</span><DateField v-model="filters.dateTo" /></div>
      </div>
    </section>

    <section v-for="s in sections" :key="s.key" class="block">
      <h3>{{ s.title }}</h3>
      <div class="pill-group" role="group" :aria-label="s.title">
        <button
          v-for="c in s.visible"
          :key="c.value"
          type="button"
          class="pill-btn"
          :class="{ active: isOn(s.key, c.value), empty: c.count === 0 && !isOn(s.key, c.value) }"
          :aria-pressed="isOn(s.key, c.value)"
          @click="toggle(s.key, c.value)"
        >{{ c.label }} <span class="pill-count">{{ c.count }}</span></button>
        <button v-if="s.hidden" type="button" class="more" @click="expanded.add(s.key)">
          Voir {{ s.hidden }} de plus
        </button>
      </div>
    </section>

    <template #footer>
      <AppButton variant="muted" ghost size="lg" class="action" @click="$emit('reset')">Tout effacer</AppButton>
      <AppButton variant="primary" size="lg" class="action main" @click="$emit('close')">
        {{ count ? `Voir ${plural(count, 'crise')}` : 'Aucune crise' }}
      </AppButton>
    </template>
  </AppSheet>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import AppSheet from './AppSheet.vue'
import AppButton from './AppButton.vue'
import DateField from './DateField.vue'
import { filterChoices, PERIODES, type ChoiceKey, type ListFilters } from '../utils/migraineFilters'
import { plural } from '../utils/text'
import type { Migraine } from '../types/migraine'

const props = defineProps<{ migraines: Migraine[]; count: number }>()
defineEmits<{ close: []; reset: [] }>()
const filters = defineModel<ListFilters>({ required: true })

const SHOWN = 6
const TITLES: [ChoiceKey, string][] = [
  ['etats', 'État'],
  ['intensites', 'Intensité'],
  ['medocs', 'Traitement pris'],
  ['symptomes', 'Symptômes'],
  ['declencheurs', 'Déclencheurs'],
  ['zones', 'Zone'],
]
const expanded = reactive(new Set<ChoiceKey>())

const isOn = (key: ChoiceKey, value: string) => filters.value[key].includes(value)

const sections = computed(() =>
  TITLES.map(([key, title]) => {
    const all = filterChoices(props.migraines, filters.value, key)
    const visible = expanded.has(key) ? all : all.filter((c, i) => i < SHOWN || isOn(key, c.value))
    return { key, title, visible, hidden: all.length - visible.length }
  }).filter((s) => s.visible.length > 0),
)

function toggle(key: ChoiceKey, value: string) {
  const current = filters.value[key]
  filters.value[key] = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
}
</script>

<style scoped>
.block + .block {
  margin-top: 0.5rem;
}
h3 {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  font-weight: 600;
}
.pill-btn {
  font-family: inherit;
}
.pill-count {
  margin-left: 0.15rem;
  font-size: 0.78rem;
  opacity: 0.75;
}
.pill-btn.empty {
  opacity: 0.5;
}
.more {
  min-height: 2.75rem;
  padding: 0 0.5rem;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.85rem;
  text-decoration: underline;
  text-underline-offset: 0.2rem;
  cursor: pointer;
}
.dates {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.date-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.date-row > span {
  min-width: 1.75rem;
  color: var(--color-muted);
  font-size: 0.9rem;
}
.action {
  min-height: 2.75rem;
}
.main {
  flex: 1;
}
</style>
