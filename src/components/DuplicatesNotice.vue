<template>
  <div v-if="total > 0" class="dup-notice" role="status">
    <span class="dup-text">
      {{ plural(total, 'crise semble enregistrée', 'crises semblent enregistrées') }} plusieurs fois.
    </span>
    <button type="button" class="dup-btn" @click="open = true">Voir</button>

    <ConfirmDialog
      v-if="open"
      title="Crises en double"
      :message="intro"
      :confirm-label="report.mergeable.length ? 'Regrouper' : 'Compris'"
      cancel-label="Plus tard"
      safe
      @confirm="confirm"
      @cancel="open = false"
      @dismiss="open = false"
    >
      <ul v-if="report.mergeable.length" class="dup-list">
        <li v-for="g in report.mergeable" :key="g.merged.id">
          <strong>{{ formatDateWithYear(g.merged.date) }}, {{ g.merged.heureDebut }}</strong>
          <span>{{ g.originals.length }} copies → 1 · {{ summary(g.merged) }}</span>
        </li>
      </ul>
      <template v-if="report.conflicting.length">
        <p class="dup-conflict">
          Ces copies se contredisent. Rien n'est changé : garde la bonne et supprime les autres depuis la liste.
        </p>
        <ul class="dup-list">
          <li v-for="copies in report.conflicting" :key="copies[0].id">
            <strong>{{ formatDateWithYear(copies[0].date) }}, {{ copies[0].heureDebut }}</strong>
            <span>{{ copies.length }} copies différentes</span>
          </li>
        </ul>
      </template>
    </ConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmDialog from './ConfirmDialog.vue'
import { useMigrainesStore } from '../stores/migraines'
import { useToastStore } from '../stores/toast'
import { findDuplicates } from '../utils/duplicates'
import { formatDateWithYear } from '../utils/date'
import { durationLabel } from '../utils/ongoing'
import { plural } from '../utils/text'
import type { Migraine } from '../types/migraine'

const props = defineProps<{ migraines: Migraine[] }>()

const store = useMigrainesStore()
const toastStore = useToastStore()
const open = ref(false)

const report = computed(() => findDuplicates(props.migraines))
const total = computed(() => report.value.mergeable.length + report.value.conflicting.length)
const intro = computed(() =>
  report.value.mergeable.length
    ? "Même date et même heure de début. Prises, symptômes, notes et heure de fin de toutes les copies sont conservés. Une copie dont l'heure de début a été corrigée n'apparaît pas ici."
    : 'Même date et même heure de début.',
)

function summary(m: Migraine): string {
  const parts = [durationLabel(m)]
  if (m.medocs.length) parts.push(plural(m.medocs.length, 'prise'))
  if (m.symptomes.length) parts.push(plural(m.symptomes.length, 'symptôme'))
  if (m.notes) parts.push('notes')
  return parts.join(', ')
}

function confirm() {
  open.value = false
  const groups = report.value.mergeable
  if (!groups.length) return
  const undo = store.mergeDuplicates(groups)
  toastStore.add({
    type: 'success',
    message: `${plural(groups.length, 'crise regroupée', 'crises regroupées')}`,
    action: { label: 'Annuler', handler: undo },
  })
}
</script>

<style scoped>
.dup-notice {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.35rem 0.75rem;
  border-radius: 0.6rem;
  background: color-mix(in srgb, var(--color-info) 12%, var(--color-surface));
  font-size: 0.88rem;
  text-align: left;
}
.dup-text {
  flex: 1;
}
.dup-btn {
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 1px solid var(--color-info);
  border-radius: 1.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.dup-list {
  max-height: 40dvh;
  overflow-y: auto;
  margin-bottom: 1.25rem;
  font-size: 0.85rem;
}
.dup-list li {
  display: flex;
  flex-direction: column;
  padding: 0.5rem 0;
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
}
.dup-list span,
.dup-conflict {
  color: var(--color-muted);
}
.dup-conflict {
  margin-bottom: 0.5rem;
  font-size: 0.85rem;
}
</style>
