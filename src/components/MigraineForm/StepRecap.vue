<template>
  <div class="step">
    <button
      v-for="row in rows"
      :key="row.label"
      type="button"
      class="recap-row recap-btn"
      @click="$emit('go', row.step)"
    >
      <component :is="row.icon" :size="19" class="recap-glyph" aria-hidden="true" />
      <span class="recap-content">
        <span class="recap-label">{{ row.label }}</span>
        <span v-if="row.lines.length" class="recap-value">
          <span v-if="row.label === 'Intensité'" class="intensity-badge" :style="{ background: intensityColor(model.intensite) }">{{ model.intensite }}</span>
          <span v-for="(line, i) in row.lines" :key="i" class="recap-line">{{ line }}</span>
        </span>
        <span v-else class="recap-add">Ajouter</span>
      </span>
      <ChevronRight :size="18" class="recap-chevron" aria-hidden="true" />
    </button>

    <button v-if="editId" type="button" class="btn-delete-ghost" @click="$emit('delete')">
      Supprimer cette crise
    </button>
    <button v-else type="button" class="btn-delete-ghost" @click="$emit('cancel')">
      Annuler cette crise
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import { Brain, ChevronRight, Clock, FileText, Gauge, Heart, Pill, Zap } from 'lucide-vue-next'
import { intensityColor, intensityLabel } from '../../utils/intensity'
import { zoneLabel } from '../../utils/zone'
import { formatDateWithYear } from '../../utils/date'
import { durationLabel, isEndUnknown } from '../../utils/ongoing'
import type { MigraineDraft } from './draft'

defineProps<{ editId?: string }>()
defineEmits<{ go: [step: number]; delete: []; cancel: [] }>()

const model = defineModel<MigraineDraft>({ required: true })

interface RecapRow {
  step: number
  icon: Component
  label: string
  lines: string[]
}

const rows = computed<RecapRow[]>(() => {
  const m = model.value
  const zone = zoneLabel(m.zone)
  const horaires =
    m.heureFin === null || isEndUnknown(m)
      ? `Début ${m.heureDebut} · ${durationLabel(m)}`
      : `${m.heureDebut} – ${m.heureFin} · ${durationLabel(m)}`
  const medocs = m.medocs.map((p) => `${p.nom} · ${p.heure}`)
  if (m.avortee) medocs.push(m.avortee === true ? 'Crise stoppée net' : 'Crise stoppée net (probable)')

  return [
    { step: 0, icon: Clock, label: 'Date et durée', lines: [formatDateWithYear(m.date), horaires] },
    { step: 1, icon: Gauge, label: 'Intensité', lines: m.intensiteParDefaut ? [] : [intensityLabel(m.intensite)] },
    { step: 2, icon: Pill, label: 'Médicaments', lines: medocs },
    { step: 3, icon: Heart, label: 'Symptômes', lines: m.symptomes.length ? [m.symptomes.map((s) => s.nom).join(', ')] : [] },
    { step: 4, icon: Brain, label: 'Zone', lines: zone ? [zone] : [] },
    { step: 5, icon: Zap, label: 'Déclencheurs', lines: m.declencheurs.length ? [m.declencheurs.map((d) => d.nom).join(', ')] : [] },
    { step: 6, icon: FileText, label: 'Notes', lines: m.notes ? [m.notes] : [] },
  ]
})
</script>

<style scoped>
.recap-btn {
  width: 100%;
  min-height: 3.25rem;
  align-items: center;
  border: 1px solid transparent;
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.recap-btn:hover {
  border-color: var(--color-accent);
}
.recap-content,
.recap-label,
.recap-line {
  display: block;
}
.recap-value {
  display: block;
  overflow-wrap: anywhere;
}
.recap-value:has(.intensity-badge) {
  display: flex;
  align-items: center;
}
.recap-glyph {
  flex-shrink: 0;
  color: var(--color-accent);
}
.recap-add {
  font-size: 0.95rem;
  color: var(--color-accent);
}
.recap-chevron {
  color: var(--color-muted);
  flex-shrink: 0;
}
.intensity-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  color: #1c1726;
  font-weight: 700;
  font-size: 0.8rem;
  margin-right: 0.4rem;
}
.btn-delete-ghost {
  width: 100%;
  margin-top: 1.25rem;
  min-height: 2.75rem;
  padding: 0.6rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-danger);
  background: transparent;
  color: var(--color-danger);
  font-size: 0.85rem;
  cursor: pointer;
}
.btn-delete-ghost:hover {
  background: color-mix(in srgb, var(--color-danger) 10%, transparent);
}
</style>
