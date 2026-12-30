<template>
  <section class="days-card" aria-labelledby="days-title">
    <h2 id="days-title" class="days-title">
      <strong>{{ headline.value }}</strong> {{ headline.unit }}
    </h2>
    <p v-if="comparison" class="days-change" :class="comparison.tone">
      <component :is="comparison.icon" :size="18" aria-hidden="true" />
      {{ comparison.text }}
    </p>
    <p class="days-context">{{ context }}</p>

    <p class="bars-readout" aria-live="polite">
      <template v-if="active">
        <strong>{{ capitalizeFirstLetter(active.title) }}</strong> {{ readout(active) }}
      </template>
      <template v-else>{{ caption }}</template>
    </p>

    <div
      class="bars"
      :class="[`bars--${scale}`, { 'bars--dense': bars.length > 12 }]"
      role="group"
      tabindex="0"
      :aria-label="`${caption}. Flèches gauche et droite pour parcourir.`"
      @mouseleave="activeIndex = null"
      @blur="activeIndex = null"
      @keydown.left.prevent="move(-1)"
      @keydown.right.prevent="move(1)"
    >
      <div
        v-for="(b, i) in bars"
        :key="b.key"
        class="bar-slot"
        :class="{ active: i === activeIndex }"
        @mouseenter="activeIndex = i"
        @click="activeIndex = i"
      >
        <span class="bar-track">
          <span
            class="bar"
            :class="{ empty: !b.value }"
            :style="b.value ? { height: `${(b.value / scaleMax) * 100}%`, background: barColor(b) } : undefined"
          />
        </span>
        <span class="bar-tick" aria-hidden="true">{{ b.tick }}</span>
      </div>
    </div>

    <ul v-if="scale === 'jour'" class="bars-legend" aria-label="Couleur selon l'intensité">
      <li v-for="l in [2, 5, 7, 9]" :key="l">
        <span class="legend-dot" :style="{ background: intensityColor(l) }" />{{ intensityLabel(l) }}
      </li>
    </ul>

    <button type="button" class="link-btn" @click="$emit('detail')">
      Voir l'évolution en détail
      <ChevronRight :size="16" aria-hidden="true" />
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronRight, Equal, TrendingDown, TrendingUp } from 'lucide-vue-next'
import type { Migraine } from '../../types/migraine'
import { formatDateWithYear } from '../../utils/date'
import { intensityColor, intensityLabel } from '../../utils/intensity'
import {
  barScale, formatDecimal, migraineBars, migraineDaysSummary, periodEvolution, rangeWindows, windowLength,
  type MigraineBar, type StatsRange,
} from '../../utils/statsOverview'
import { capitalizeFirstLetter, plural } from '../../utils/text'

const props = defineProps<{ migraines: Migraine[]; range: StatsRange }>()
defineEmits<{ detail: [] }>()

const activeIndex = ref<number | null>(null)
watch(() => props.range, () => { activeIndex.value = null })

const summary = computed(() => migraineDaysSummary(props.migraines, props.range))
const scale = computed(() => barScale(props.migraines, props.range))
const bars = computed(() => migraineBars(props.migraines, props.range))
const window = computed(() => rangeWindows(props.range).current)
/** Jusqu'à 30 jours, on lit un nombre constaté, pas une moyenne par mois. */
const shortLength = computed(() => (windowLength(window.value) <= 30 ? windowLength(window.value) : null))
const active = computed(() => (activeIndex.value === null ? null : bars.value[activeIndex.value] ?? null))

const headline = computed(() => {
  const n = summary.value.perMonth
  const unit = `${n >= 2 ? 'jours' : 'jour'} de migraine`
  return {
    value: formatDecimal(n),
    unit: shortLength.value ? `${unit} en ${plural(shortLength.value, 'jour')}` : `${unit} par mois`,
  }
})

const previousLabel: Record<Extract<StatsRange, string>, string> = {
  '30j': 'les 30 jours précédents',
  '3m': 'les 3 mois précédents',
  '12m': "l'année précédente",
}

const comparison = computed(() => {
  // Sur une longue période choisie, l'évolution se lit entre son début et sa fin.
  const evolution = typeof props.range === 'object' ? periodEvolution(props.migraines, window.value) : null
  if (evolution) {
    const { first, last } = evolution
    const text = `${formatDecimal(last)} par mois ces 3 derniers mois, contre ${formatDecimal(first)} les 3 premiers`
    if (Math.abs(last - first) < 0.5) return { icon: Equal, tone: '', text }
    return last < first ? { icon: TrendingDown, tone: 'better', text } : { icon: TrendingUp, tone: 'worse', text }
  }
  const { change } = summary.value
  if (change === null) return null
  const than = typeof props.range === 'string'
    ? previousLabel[props.range]
    : `les ${windowLength(window.value)} jours d'avant`
  if (Math.abs(change) < 0.5) return { icon: Equal, tone: '', text: `Stable par rapport à ${than}` }
  const n = Math.abs(change)
  const amount = `${formatDecimal(n)} ${n >= 2 ? 'jours' : 'jour'}`
  const per = shortLength.value ? '' : ' par mois'
  return change < 0
    ? { icon: TrendingDown, tone: 'better', text: `${amount} de moins${per} que ${than}` }
    : { icon: TrendingUp, tone: 'worse', text: `${amount} de plus${per} que ${than}` }
})

const context = computed(() => {
  const { crises, days } = summary.value
  const first = props.migraines.reduce((min, m) => (m.date < min ? m.date : min), '9999')
  const start = window.value.start
  const since = first > start && first !== '9999' ? `, depuis la première notée (${formatDateWithYear(first).toLowerCase()})` : ''
  if (shortLength.value) return `${plural(crises, 'crise')} au total${since}.`
  return `${plural(crises, 'crise')} sur ${plural(days, 'jour')} au total${since}.`
})

const caption = computed(
  () => ({
    jour: 'Intensité jour par jour',
    semaine: 'Jours de migraine par semaine',
    mois: 'Jours de migraine par mois',
    trimestre: 'Jours de migraine par mois, en moyenne par trimestre',
    annee: 'Jours de migraine par mois, en moyenne par an',
  })[scale.value],
)

const scaleMax = computed(() => {
  if (scale.value === 'jour') return 10
  if (scale.value === 'semaine') return 7
  return Math.max(8, ...bars.value.map((b) => b.value))
})

function barColor(b: MigraineBar): string {
  if (b.unrated) return 'var(--color-muted)'
  return scale.value === 'jour' ? intensityColor(b.value) : 'var(--color-accent)'
}

function readout(b: MigraineBar): string {
  if (!b.crises) return b.value ? `${plural(b.value, 'jour')} de migraine` : 'aucune crise'
  if (scale.value === 'jour') {
    if (b.unrated) return 'intensité non notée'
    const level = `${b.value}/10, ${intensityLabel(b.value).toLowerCase()}`
    return b.crises > 1 ? `${b.crises} crises, jusqu'à ${level}` : level
  }
  if (scale.value === 'trimestre' || scale.value === 'annee')
    return `${formatDecimal(b.value)} ${b.value >= 2 ? 'jours' : 'jour'} de migraine par mois, ${plural(b.crises, 'crise')}`
  return `${plural(b.value, 'jour')} de migraine, ${plural(b.crises, 'crise')}`
}

function move(step: number) {
  const last = bars.value.length - 1
  const from = activeIndex.value ?? (step < 0 ? last + 1 : -1)
  activeIndex.value = Math.min(last, Math.max(0, from + step))
}
</script>

<style scoped>
.days-card {
  display: flex;
  flex-direction: column;
}
.days-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  line-height: 1.2;
}
.days-title strong {
  font-size: 3rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  margin-right: 0.15rem;
}
.days-change {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  margin-top: 0.6rem;
  font-size: 0.95rem;
  line-height: 1.3;
  color: var(--color-text);
}
.days-change svg { flex-shrink: 0; color: var(--color-muted); }
.days-change.better svg { color: var(--color-success); }
.days-change.worse svg { color: var(--color-danger); }
.days-context {
  margin-top: 0.3rem;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--color-muted);
}
.bars-readout {
  margin-top: 1.1rem;
  min-height: 1.4em;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--color-muted);
}
.bars-readout strong { color: var(--color-text); }
.bars {
  display: flex;
  margin-top: 0.4rem;
  border-radius: 0.4rem;
}
.bars:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 4px;
}
.bar-slot {
  flex: 1 1 0;
  min-width: 0;
  cursor: pointer;
}
.bar-track {
  display: flex;
  align-items: flex-end;
  height: 7rem;
  padding: 0 1px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-muted) 45%, transparent);
}
.bars:not(.bars--jour) .bar-track { padding: 0 12%; }
.bar-slot.active .bar-track { background: color-mix(in srgb, var(--color-muted) 16%, transparent); }
.bar {
  display: block;
  width: 100%;
  max-width: 1.5rem;
  margin: 0 auto;
  border-radius: 3px 3px 0 0;
}
.bar.empty { height: 0; }
.bar-tick {
  display: block;
  width: 0;
  margin: 0.3rem auto 0;
  min-height: 1.2em;
  font-size: 0.75rem;
  line-height: 1.2;
  color: var(--color-muted);
  white-space: nowrap;
  overflow: visible;
  text-indent: -1.1em;
}
.bars--mois .bar-tick { text-indent: -0.3em; }
.bars--mois.bars--dense .bar-tick { text-indent: -1.1em; }
.bars-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.9rem;
  margin-top: 0.5rem;
  font-size: 0.78rem;
  color: var(--color-muted);
}
.bars-legend li { display: inline-flex; align-items: center; gap: 0.35rem; }
.legend-dot { width: 0.65rem; height: 0.65rem; border-radius: 2px; }
.link-btn { margin-top: 0.4rem; }
@container stats (min-width: 700px) {
  .bar-track { height: 10rem; }
  .days-title { font-size: 1.35rem; }
  .days-title strong { font-size: 3.4rem; }
}
/* Mode doux : mêmes teintes, adoucies comme le reste de l'app. */
:global([data-theme='migraine'] .days-card :is(.bar, .legend-dot)) {
  filter: saturate(0.45) brightness(0.85);
}
</style>
