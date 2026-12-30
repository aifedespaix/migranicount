<template>
  <section class="periods">
    <h3>Périodes de prise</h3>
    <ul v-if="periods.length">
      <li v-for="p in periods" :key="p.id">
        <span>{{ formatPeriod(p) }}</span>
        <button type="button" :aria-label="`Modifier la période ${formatPeriod(p)}`" @click="edit(p)">
          <Pencil :size="16" />
        </button>
        <button type="button" class="danger" :aria-label="`Supprimer la période ${formatPeriod(p)}`" @click="remove(p)">
          <Trash2 :size="16" />
        </button>
      </li>
    </ul>
    <div v-if="editing" class="edit">
      <label>
        <span>Début</span>
        <input v-model="editing.startDate" type="date" class="field-input" />
      </label>
      <label v-if="!editing.ongoing">
        <span>Fin</span>
        <input v-model="editing.endDate" type="date" class="field-input" />
      </label>
      <label class="ongoing">
        <input v-model="editing.ongoing" type="checkbox" />
        Toujours en cours
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="actions">
        <AppButton type="button" variant="muted" ghost @click="editing = null">Annuler</AppButton>
        <AppButton type="button" variant="primary" ghost @click="commit">
          {{ editing.id ? 'Valider la période' : 'Ajouter la période' }}
        </AppButton>
      </div>
    </div>
    <AppButton v-else type="button" variant="muted" ghost class="add" @click="add">
      <Plus :size="16" />
      Ajouter une période
    </AppButton>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import AppButton from './AppButton.vue'
import { periodsOverlap } from '../lib/periodMerge'
import { useMedocsFavorisStore } from '../stores/medocsFavoris'
import { useToastStore } from '../stores/toast'
import { todayISO } from '../utils/date'
import { formatPeriod } from '../utils/period'
import type { TreatmentPeriod } from '../types/migraine'

const props = defineProps<{ medocId: string }>()

const store = useMedocsFavorisStore()
const toastStore = useToastStore()
const periods = computed(() => store.favoris.find((m) => m.id === props.medocId)?.treatmentPeriods ?? [])

const editing = ref<{ id: string | null; startDate: string; endDate: string; ongoing: boolean } | null>(null)
const error = ref('')
watch(editing, () => { error.value = '' }, { deep: true })

function add() {
  editing.value = { id: null, startDate: todayISO(), endDate: '', ongoing: true }
}
function edit(p: TreatmentPeriod) {
  editing.value = { id: p.id, startDate: p.startDate, endDate: p.endDate ?? '', ongoing: p.endDate === null }
}
function remove(p: TreatmentPeriod) {
  store.removePeriod(props.medocId, p.id)
  toastStore.add({
    type: 'removed',
    message: 'Période supprimée',
    action: { label: 'Annuler', handler: () => store.addPeriod(props.medocId, { startDate: p.startDate, endDate: p.endDate }) },
  })
}

/** Enregistre la période en cours de saisie. Faux si elle est incorrecte. */
function commit(): boolean {
  if (!editing.value) return true
  const { id, startDate, endDate, ongoing } = editing.value
  if (!startDate) {
    error.value = 'Indique la date de début de la période.'
    return false
  }
  const period = { startDate, endDate: ongoing ? null : endDate || null }
  if (period.endDate && period.endDate < startDate) {
    error.value = 'La date de fin doit être après la date de début.'
    return false
  }
  if (periods.value.some((p) => p.id !== id && periodsOverlap(p, period))) {
    toastStore.add({ type: 'info', message: 'Période enregistrée, mais elle en chevauche une autre pour ce médicament' })
  }
  if (id === null) store.addPeriod(props.medocId, period)
  else store.updatePeriod(props.medocId, id, period)
  editing.value = null
  return true
}

defineExpose({ commit, editing })
</script>

<style scoped>
.periods {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.85rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
}
h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
}
li {
  display: flex;
  align-items: center;
  font-size: 0.9rem;
}
li span {
  flex: 1;
}
li button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: none;
  background: none;
  color: var(--color-muted);
  cursor: pointer;
}
li button.danger {
  color: var(--color-danger);
}
.edit {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.edit label {
  display: flex;
  flex: 1 1 8rem;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.edit .ongoing {
  flex: 1 1 100%;
  flex-direction: row;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.5rem;
  color: var(--color-text);
  cursor: pointer;
}
.ongoing input {
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  accent-color: var(--color-accent);
}
.error {
  flex: 1 1 100%;
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-danger);
}
.actions {
  display: flex;
  flex: 1 1 100%;
  gap: 0.5rem;
}
.actions .app-btn,
.add {
  flex: 1;
  min-height: 2.75rem;
}
</style>
