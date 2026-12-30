<template>
  <div class="step when-step">
    <div class="when-block">
      <span class="when-label">Date</span>
      <div class="when-row">
        <DateField v-model="model.date" :max="today" />
      </div>
      <div class="when-row">
        <button type="button" class="pill-btn quick-pill" :class="{ active: model.date === today }" @click="model.date = today">
          Aujourd'hui
        </button>
        <button type="button" class="pill-btn quick-pill" :class="{ active: model.date === yesterday }" @click="model.date = yesterday">
          Hier
        </button>
      </div>
    </div>

    <div class="when-block">
      <span class="when-label">Heure de début</span>
      <div class="when-row">
        <TimeField v-model="model.heureDebut" />
      </div>
      <div class="when-row">
        <template v-if="model.date === today">
          <button
            v-for="s in justNow"
            :key="s.label"
            type="button"
            class="pill-btn quick-pill"
            @click="startedAgo(s.minutes)"
          >{{ s.label }}</button>
        </template>
        <template v-else>
          <button
            v-for="m in dayMoments"
            :key="m.label"
            type="button"
            class="pill-btn quick-pill"
            :class="{ active: model.heureDebut === m.heure }"
            @click="model.heureDebut = m.heure"
          >{{ m.label }}</button>
        </template>
      </div>
    </div>

    <div class="when-block">
      <span class="when-label">La crise est…</span>
      <div class="segmented" role="radiogroup" aria-label="État de la crise">
        <button
          type="button"
          role="radio"
          class="segment"
          :class="{ active: model.heureFin === null }"
          :aria-checked="model.heureFin === null"
          @click="reopen"
        >En cours</button>
        <button
          type="button"
          role="radio"
          class="segment"
          :class="{ active: model.heureFin !== null }"
          :aria-checked="model.heureFin !== null"
          @click="markEnded"
        >Terminée</button>
      </div>
      <p v-if="model.heureFin === null" class="when-hint">
        Tu pourras indiquer la fin plus tard, depuis l'accueil.
      </p>
    </div>

    <div v-if="model.heureFin !== null" class="when-block">
      <span class="when-label">Heure de fin</span>
      <div class="when-row">
        <TimeField v-model="heureFinModel" />
        <button type="button" class="pill-btn quick-pill" @click="model.heureFin = nowHHmm()">Maintenant</button>
        <span v-if="!isEndUnknown(model)" class="when-duration">Durée : {{ durationLabel(model) }}</span>
      </div>
      <LongEnd v-if="canBeLong" v-model="dateFin" :start="model.date" :suggested="suggestedEnd" />
      <p v-if="isEndUnknown(model)" class="when-hint">
        Indique l'heure de fin pour connaître la durée. Sinon, elle restera « à renseigner ».
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import DateField from '../DateField.vue'
import LongEnd from '../LongEnd.vue'
import TimeField from '../TimeField.vue'
import { addDaysISO, nowHHmm, toHHmm, toISODate, todayISO } from '../../utils/date'
import { dayOf, lastNoted } from '../../utils/evolution'
import { durationLabel, isEndUnknown, startedOverADayAgo } from '../../utils/ongoing'
import type { MigraineDraft } from './draft'

const model = defineModel<MigraineDraft>({ required: true })

const today = todayISO()
const now = new Date()
const yesterday = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))

const justNow = [
  { label: 'Maintenant', minutes: 0 },
  { label: 'Il y a 1 h', minutes: 60 },
  { label: 'Il y a 2 h', minutes: 120 },
]

/** Repères pour une crise notée après coup, quand on ne sait plus l'heure exacte. */
const dayMoments = [
  { label: 'Nuit', heure: '03:00' },
  { label: 'Matin', heure: '08:00' },
  { label: 'Après-midi', heure: '15:00' },
  { label: 'Soir', heure: '20:00' },
]

/** Change aussi la date : à 0 h 30, « il y a 1 h » tombe la veille. */
function startedAgo(minutes: number) {
  const d = new Date(Date.now() - minutes * 60_000)
  model.value.date = toISODate(d)
  model.value.heureDebut = toHHmm(d)
}

const heureFinModel = computed({
  get: () => model.value.heureFin ?? '',
  set: (v: string) => {
    model.value.heureFin = v
  },
})

// Tant que la fin n'est pas renseignée (égale au début), elle suit le début : corriger l'heure de
// début ne doit pas fabriquer une durée.
watch(
  () => model.value.heureDebut,
  (debut, previous) => {
    if (model.value.heureFin === previous && !model.value.dateFin) model.value.heureFin = debut
  },
)

// ─── Crise de plus de 24 h ──────────────────────────────────────────────────

/** Proposé seulement si c'est possible : une crise du jour garde exactement les mêmes choix. */
const canBeLong = computed(() => !!model.value.dateFin || startedOverADayAgo(model.value))
const suggestedEnd = computed(() => {
  const next = addDaysISO(model.value.date, Math.max(1, dayOf(lastNoted(model.value) ?? 0)))
  return next > today ? today : next
})
const dateFin = computed({
  get: () => model.value.dateFin,
  set: (v) => {
    model.value.dateFin = v
  },
})
watch(
  () => [model.value.date, model.value.dateFin],
  ([date, end]) => {
    if (end && end <= date!) model.value.dateFin = undefined
  },
)

function reopen() {
  model.value.heureFin = null
  model.value.dateFin = undefined
}

function markEnded() {
  if (model.value.heureFin !== null) return
  if (dayOf(lastNoted(model.value) ?? 0) > 0 && startedOverADayAgo(model.value)) {
    model.value.dateFin = suggestedEnd.value
    model.value.heureFin = nowHHmm()
    return
  }
  // Crise du jour : elle vient sans doute de se terminer. Sinon la fin reste à renseigner.
  model.value.heureFin = model.value.date === today ? nowHHmm() : model.value.heureDebut
}
</script>

<style scoped>
.when-step {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.when-block {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.when-label {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--color-muted);
}
.when-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}
/* Le bouton « Aujourd'hui » est déjà juste en dessous. */
.when-row :deep(.date-today-btn) {
  display: none;
}
.quick-pill {
  min-height: 2.5rem;
}
.segmented {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
}
.segment {
  min-height: 2.75rem;
  border: none;
  border-radius: 0.55rem;
  background: transparent;
  color: var(--color-muted);
  font: inherit;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
}
.segment.active {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}
.when-hint {
  font-size: 0.78rem;
  color: var(--color-muted);
  margin: 0;
}
.when-duration {
  font-size: 0.85rem;
  font-weight: 600;
  margin-left: auto;
}
</style>
