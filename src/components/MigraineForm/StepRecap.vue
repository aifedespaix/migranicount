<template>
  <div class="recap">
    <button type="button" class="recap-card" :aria-label="`Modifier la date et les heures : ${dateLabel}, ${whenText}`" @click="$emit('go', 'when')">
      <span class="card-head">
        <Clock :size="16" class="card-icon" />
        <span class="when-date">{{ dateLabel }}</span>
        <span v-if="!long" class="when-duration">{{ timeline.label }}</span>
        <Pencil :size="15" class="card-edit" />
      </span>
      <span class="when-line">
        <span class="when-time">{{ model.heureDebut }}</span>
        <span class="when-bar" :class="`when-bar--${timeline.state}`">
          <span v-for="mark in timeline.marks" :key="mark.id" class="when-mark" :style="{ left: `${mark.at}%` }">
            <Pill :size="11" />
          </span>
        </span>
        <span class="when-time" :class="{ 'when-time--open': timeline.state !== 'ended' }">
          {{ endText }}<small v-if="timeline.nextDay">lendemain</small>
        </span>
      </span>
      <span v-if="long" class="when-duration">{{ timeline.label }}</span>
    </button>

    <RecapEvolution v-if="evolves" :crisis="model" @go="$emit('go', 'evolution')" />

    <button v-if="!evolves" type="button" class="recap-card recap-card--half" :aria-label="`Modifier l’intensité : ${intensityText}`" @click="$emit('go', 'intensity')">
      <Pencil :size="15" class="card-edit" />
      <span class="half-body">
        <svg viewBox="0 0 64 64" class="half-art intensity-badge" aria-hidden="true">
          <circle cx="32" cy="32" r="26" class="ring-base" />
          <circle
            v-if="rated"
            cx="32"
            cy="32"
            r="26"
            class="ring-value"
            pathLength="10"
            :stroke-dasharray="`${model.intensite} 10`"
            :style="{ stroke: intensityColor(model.intensite) }"
          />
          <text x="32" y="33" class="ring-text">{{ rated ? model.intensite : '?' }}</text>
        </svg>
        <span class="half-text">
          <span class="card-label">Intensité</span>
          <span :class="rated ? 'half-value' : 'half-add'">{{ rated ? intensityLabel(model.intensite) : 'Noter' }}</span>
          <span v-if="model.activitesArretees" class="half-note">Activités arrêtées</span>
        </span>
      </span>
    </button>

    <button type="button" class="recap-card" :class="{ 'recap-card--half': !evolves }" :aria-label="`Modifier la zone : ${zone ?? 'non renseignée'}`" @click="$emit('go', 'zone')">
      <Pencil :size="15" class="card-edit" />
      <span class="half-body">
        <ZoneHead :zone="model.zone" :active="!!model.zone" class="half-art" />
        <span class="half-text">
          <span class="card-label">Zone</span>
          <span :class="zone ? 'half-value' : 'half-add'">{{ zone ?? 'Choisir' }}</span>
        </span>
      </span>
    </button>

    <button v-if="hasTreatment" type="button" class="recap-card" :aria-label="`Modifier les médicaments : ${medocsText}`" @click="$emit('go', 'medocs')">
      <span class="card-head">
        <Pill :size="16" class="card-icon" />
        <span class="card-label">Médicaments</span>
        <Pencil :size="15" class="card-edit" />
      </span>
      <span v-for="p in model.medocs" :key="p.id" class="medoc-row">
        <span class="medoc-time">{{ intakeTime(p) }}</span>
        <span class="medoc-name">{{ p.nom }}</span>
        <span v-if="p.soulagement" class="medoc-relief" :class="`medoc-relief--${p.soulagement}`">
          <component :is="RELIEF[p.soulagement].icon" :size="15" />
          {{ RELIEF[p.soulagement].label }}
        </span>
      </span>
      <span v-if="model.avortee" class="medoc-stopped">
        <ShieldCheck :size="16" />
        {{ stoppedText }}
      </span>
    </button>

    <button
      v-for="g in tagGroups"
      :key="g.step"
      type="button"
      class="recap-card"
      :class="{ 'recap-card--half': tagGroups.length === 2 }"
      :aria-label="`Modifier les ${g.label.toLowerCase()} : ${g.tags.map((t) => t.nom).join(', ')}`"
      @click="$emit('go', g.step)"
    >
      <span class="card-head">
        <component :is="g.icon" :size="16" class="card-icon" />
        <span class="card-label">{{ g.label }}</span>
        <Pencil :size="15" class="card-edit" />
      </span>
      <span class="tags">
        <span v-for="t in g.tags" :key="t.id" class="tag">{{ t.nom }}</span>
      </span>
    </button>

    <button v-if="notes" type="button" class="recap-card" :aria-label="`Modifier les notes : ${notes}`" @click="$emit('go', 'notes')">
      <span class="card-head">
        <FileText :size="16" class="card-icon" />
        <span class="card-label">Notes</span>
        <Pencil :size="15" class="card-edit" />
      </span>
      <span class="notes">{{ notes }}</span>
    </button>

    <div v-if="missing.length" class="missing" role="group" aria-label="À compléter si tu veux">
      <button v-for="m in missing" :key="m.step" type="button" class="missing-btn" @click="$emit('go', m.step)">
        <Plus :size="15" />
        {{ m.label }}
      </button>
    </div>

    <button type="button" class="recap-delete" @click="editId ? $emit('delete') : $emit('cancel')">
      <Trash2 :size="16" />
      {{ editId ? 'Supprimer cette crise' : 'Annuler cette crise' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Clock, FileText, Frown, Heart, Meh, Pencil, Pill, Plus, ShieldCheck, Smile, Trash2, Zap } from 'lucide-vue-next'
import ZoneHead from './ZoneHead.vue'
import { recapTimeline } from './recapTimeline'
import { intensityColor, intensityLabel } from '../../utils/intensity'
import { zoneLabel } from '../../utils/zone'
import RecapEvolution from './RecapEvolution.vue'
import { hasEvolution, dayLabel } from '../../utils/evolution'
import { intakeDate } from '../../utils/migraineDays'
import { formatMigraineTitleDate } from '../../utils/date'
import { isLong } from '../../utils/ongoing'
import type { StepKey } from './stepNav'
import type { MedocPris } from '../../types/migraine'
import type { MigraineDraft } from './draft'

defineProps<{ editId?: string }>()
defineEmits<{ go: [step: StepKey]; delete: []; cancel: [] }>()

const model = defineModel<MigraineDraft>({ required: true })

const RELIEF = {
  oui: { icon: Smile, label: 'Soulagé' },
  partiel: { icon: Meh, label: 'Un peu' },
  non: { icon: Frown, label: 'Sans effet' },
}

const long = computed(() => isLong(model.value) && (model.value.heureFin !== null || !!model.value.evolution))
const evolves = computed(() => hasEvolution(model.value))

function intakeTime(p: MedocPris): string {
  if (!long.value) return p.heure
  const day = new Date(intakeDate(model.value, p) + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short' })
  return `${day} ${p.heure}`
}

const dateLabel = computed(() => {
  if (long.value) {
    const from = dayLabel(model.value.date, 0, 'short').toLowerCase()
    if (!model.value.dateFin) return `Depuis le ${formatMigraineTitleDate(model.value.date).toLowerCase()}`
    return `Du ${from} au ${formatMigraineTitleDate(model.value.dateFin).toLowerCase()}`
  }
  const label = new Date(`${model.value.date}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return label.charAt(0).toUpperCase() + label.slice(1)
})
const timeline = computed(() => recapTimeline(model.value))
const endText = computed(() => {
  if (timeline.value.state === 'ended') return model.value.heureFin
  return timeline.value.state === 'ongoing' ? 'En cours' : '?'
})
const whenText = computed(() => `de ${model.value.heureDebut} à ${endText.value}, ${timeline.value.label}`)

const rated = computed(() => !model.value.intensiteParDefaut)
const intensityText = computed(() =>
  rated.value ? `${model.value.intensite} sur 10, ${intensityLabel(model.value.intensite)}` : 'pas encore notée',
)
const zone = computed(() => zoneLabel(model.value.zone))

const hasTreatment = computed(() => model.value.medocs.length > 0 || !!model.value.avortee)
const stoppedText = computed(() => (model.value.avortee === true ? 'Crise stoppée net' : 'Crise probablement stoppée net'))
const medocsText = computed(() => {
  const lines = model.value.medocs.map(
    (p) => `${p.nom} à ${intakeTime(p)}${p.soulagement ? `, ${RELIEF[p.soulagement].label.toLowerCase()}` : ''}`,
  )
  if (model.value.avortee) lines.push(stoppedText.value)
  return lines.join(' ; ')
})

const allTagGroups = computed(() => [
  ...(evolves.value ? [] : [{ step: 'symptoms' as StepKey, icon: Heart, label: 'Symptômes', tags: model.value.symptomes }]),
  { step: 'triggers' as StepKey, icon: Zap, label: 'Déclencheurs', tags: model.value.declencheurs },
])
const tagGroups = computed(() => allTagGroups.value.filter((g) => g.tags.length))
const notes = computed(() => model.value.notes?.trim() ?? '')

/** Rubriques vides : un petit bouton chacune, plutôt qu'un bloc qui prend la place d'une information. */
const missing = computed((): { step: StepKey; label: string }[] => [
  ...(hasTreatment.value ? [] : [{ step: 'medocs' as StepKey, label: 'Médicaments' }]),
  ...allTagGroups.value.filter((g) => !g.tags.length).map((g) => ({ step: g.step, label: g.label })),
  ...(notes.value ? [] : [{ step: 'notes' as StepKey, label: 'Notes' }]),
])
</script>

<style scoped>
.recap {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}
.recap-card {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  position: relative;
  min-width: 0;
  padding: 0.6rem 0.7rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 22%, transparent);
  border-radius: 0.85rem;
  background: var(--color-bg);
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.recap-card--half {
  grid-column: auto;
}
.recap-card:active {
  border-color: var(--color-accent);
}
@media (hover: hover) {
  .recap-card:hover { border-color: var(--color-accent); }
}
.card-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}
.card-icon {
  flex-shrink: 0;
  color: var(--color-accent);
}
.card-label {
  font-size: 0.85rem;
  color: var(--color-muted);
}
.card-edit {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--color-muted);
}
.recap-card > .card-edit {
  position: absolute;
  top: 0.6rem;
  right: 0.7rem;
}

/* ─── Quand ─── */
.when-date {
  font-size: 1rem;
  font-weight: 600;
}
.when-line {
  display: flex;
  align-items: center;
  /* Place pour une prise posée tout au bord de la frise. */
  gap: 1rem;
}
.when-time {
  flex-shrink: 0;
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.when-time small {
  display: block;
  font-size: 0.7rem;
  font-weight: 400;
  color: var(--color-muted);
}
.when-time--open {
  color: var(--color-accent);
}
.when-duration {
  font-size: 0.9rem;
  color: var(--color-muted);
}
.when-bar {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 0.35rem;
  border-radius: 1rem;
  background: var(--color-accent);
}
.when-bar--ongoing {
  background: linear-gradient(to right, var(--color-accent) 55%, color-mix(in srgb, var(--color-accent) 20%, transparent));
}
.when-bar--unknown {
  background: color-mix(in srgb, var(--color-accent) 25%, transparent);
}
.when-mark {
  position: absolute;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  border: 1.5px solid var(--color-accent);
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-accent);
  transform: translate(-50%, -50%);
}

/* ─── Intensité et zone ─── */
.half-note {
  font-size: 0.78rem;
  color: var(--color-muted);
}
.half-body {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-block: auto;
}
.half-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}
.half-art {
  width: 2.75rem;
  height: 2.75rem;
  flex-shrink: 0;
}
.half-value {
  font-size: 0.95rem;
  font-weight: 600;
}
.half-add {
  font-size: 0.95rem;
  color: var(--color-accent);
}
.ring-base,
.ring-value {
  fill: none;
  stroke-width: 7;
}
.ring-base {
  stroke: color-mix(in srgb, var(--color-muted) 22%, transparent);
}
.ring-value {
  transform: rotate(-90deg);
  transform-origin: center;
}
.ring-text {
  fill: var(--color-text);
  font-size: 22px;
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
}

/* ─── Médicaments ─── */
.medoc-row {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
}
.medoc-time {
  flex-shrink: 0;
  font-size: 0.85rem;
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
}
.medoc-name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.medoc-relief,
.medoc-stopped {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  flex-shrink: 0;
  font-size: 0.85rem;
}
.medoc-relief {
  align-self: center;
}
.medoc-relief :deep(svg),
.medoc-stopped :deep(svg) {
  flex-shrink: 0;
}
.medoc-relief--oui :deep(svg),
.medoc-stopped :deep(svg) {
  color: var(--color-success);
}
.medoc-relief--partiel :deep(svg) {
  color: var(--color-warning);
}
.medoc-relief--non :deep(svg) {
  color: var(--color-danger);
}

/* ─── Symptômes, déclencheurs, notes ─── */
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.tag {
  padding: 0.15rem 0.55rem;
  border-radius: 0.8rem;
  background: color-mix(in srgb, var(--color-accent) 15%, var(--color-surface));
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}
.notes {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
  font-size: 0.95rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

/* ─── À compléter, supprimer ─── */
.missing {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.missing-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 2.75rem;
  padding: 0 0.95rem 0 0.75rem;
  border: 1.5px dashed color-mix(in srgb, var(--color-accent) 55%, transparent);
  border-radius: 1.5rem;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}
.recap-delete {
  grid-column: 1 / -1;
  justify-self: center;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: none;
  border-radius: 0.6rem;
  background: none;
  color: var(--color-danger);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}
</style>
