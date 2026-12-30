<template>
  <TaskPage v-if="form" title="Modifier le médicament" @back="requestLeave()">
    <form id="medication-form" class="medication" @submit.prevent="save">
      <MedocEssentials v-model="form" />

      <div v-if="missingCount" class="fill">
        <BookOpenCheck :size="20" aria-hidden="true" />
        <span>{{ plural(missingCount, 'champ vide peut être rempli', 'champs vides peuvent être remplis') }} avec les informations officielles.</span>
        <button type="button" @click="fill">Remplir</button>
      </div>

      <details v-if="form.isLongTermTreatment" open>
        <summary>
          <span class="summary-text"><strong>Périodes de prise</strong></span>
          <ChevronDown :size="20" aria-hidden="true" />
        </summary>
        <TreatmentPeriods ref="periodsRef" :medoc-id="id" />
      </details>

      <details v-for="s in SECTIONS" :key="s.field">
        <summary>
          <span class="summary-text">
            <strong>{{ s.label }}</strong>
            <span class="preview">{{ form[s.field].trim() || 'Rien de noté' }}</span>
          </span>
          <ChevronDown :size="20" aria-hidden="true" />
        </summary>
        <div class="section-body">
          <textarea v-model="form[s.field]" rows="4" :aria-label="s.label" :placeholder="s.placeholder" />
          <div v-if="official[s.field] && form[s.field].trim() && official[s.field] !== form[s.field]" class="official">
            <p><strong>D'après la source officielle :</strong> {{ official[s.field] }}</p>
            <button type="button" @click="form[s.field] = official[s.field]!">Remplacer mon texte par celui-ci</button>
          </div>
          <MedocEffects v-if="s.field === 'sideEffects'" :nom="form.nom" serious-only />
        </div>
      </details>
      <p v-if="reference?.source" class="source">
        Informations officielles : <a :href="reference.source.url" target="_blank" rel="noopener noreferrer">{{ reference.source.nom }}</a>.
        Elles ne remplacent ni la notice complète, ni l'avis d'un médecin ou d'un pharmacien.
      </p>
    </form>
    <template #footer>
      <AppButton type="submit" form="medication-form" variant="primary" size="lg" class="save" :disabled="!form.nom.trim()">Enregistrer</AppButton>
    </template>
  </TaskPage>

  <UnsavedChangesDialog
    v-if="pending"
    title="Modifications non enregistrées"
    :message="`Tu n'as pas enregistré « ${form?.nom.trim() || 'sans nom'} ».`"
    stay-label="Continuer la saisie"
    confirm-label="Enregistrer"
    discard-label="Abandonner les modifications"
    @stay="pending = null"
    @confirm="confirmPending"
    @discard="exit()"
  />
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { BookOpenCheck, ChevronDown } from 'lucide-vue-next'
import AppButton from '../components/AppButton.vue'
import MedocEffects from '../components/MedocEffects.vue'
import MedocEssentials from '../components/MedocEssentials.vue'
import TaskPage from '../components/TaskPage.vue'
import TreatmentPeriods from '../components/TreatmentPeriods.vue'
import UnsavedChangesDialog from '../components/UnsavedChangesDialog.vue'
import { useLeavePage } from '../composables/useLeavePage'
import { overlaysSettled, pushOverlay } from '../composables/useOverlay'
import { missingValues, referenceValues } from '../lib/medocReference'
import { referenceFor } from '../lib/molecules'
import { useMedocsFavorisStore } from '../stores/medocsFavoris'
import { useToastStore } from '../stores/toast'
import { changedFields, toMedocForm, type MedocForm } from '../utils/medocForm'
import { capitalizeFirstLetter, plural } from '../utils/text'

// `/medicament?id=…` : l'essentiel en haut, le reste dans des sections à ouvrir.
const SECTIONS = [
  { field: 'description', label: 'Description', placeholder: 'À quoi il sert, dosage, forme…' },
  { field: 'expectedEffects', label: 'Effets attendus', placeholder: 'Ce que tu en attends, et en combien de temps' },
  { field: 'sideEffects', label: 'Effets secondaires', placeholder: 'Ceux que tu ressens, ou ceux à surveiller' },
] as const

const route = useRoute()
const router = useRouter()
const store = useMedocsFavorisStore()
const toastStore = useToastStore()
const leave = useLeavePage('catalogue')

const id = String(route.query.id ?? '')
const find = () => store.favoris.find((f) => f.id === id)
const medoc = find()
const form = ref<MedocForm | null>(medoc ? toMedocForm(medoc) : null)
const initial = { ...form.value } as MedocForm
const periodsRef = ref<InstanceType<typeof TreatmentPeriods> | null>(null)
/** Lien vers un médicament supprimé, ou absent de cet appareil. */
if (!medoc) void leave()

const reference = computed(() => referenceFor(form.value?.nom ?? ''))
const official = computed(() => referenceValues(form.value?.nom ?? ''))
const missing = computed(() => (form.value ? missingValues(form.value) : {}))
const missingCount = computed(() => Object.keys(missing.value).length)
function fill() {
  if (form.value) Object.assign(form.value, missing.value)
}

// ─── Enregistrement ─────────────────────────────────────────────────────────

/** Faux si la fiche doit rester ouverte. */
function commit(): boolean {
  const f = form.value
  const nom = capitalizeFirstLetter(f?.nom.trim() ?? '')
  // Une période laissée ouverte s'enregistre aussi ; si elle est incorrecte, la fiche reste ouverte.
  if (!f || !nom || periodsRef.value?.commit() === false) return false
  const now = find()
  if (!now) {
    toastStore.add({ type: 'danger', message: 'Ce médicament a été supprimé sur un autre appareil. Rien n’a été enregistré.' })
    return true
  }
  const changes = changedFields(initial, { ...f, nom })
  if (Object.keys(changes).length) {
    store.replace({ ...now, ...changes })
    toastStore.add({ type: 'success', message: `« ${nom} » enregistré` })
  }
  return true
}
function save() {
  if (commit()) exit()
}

// ─── Protection contre la perte de saisie ───────────────────────────────────

const pending = ref<(() => void) | null>(null)
const done = ref(false)
const dirty = computed(() =>
  !done.value && !!form.value && (Object.keys(changedFields(initial, form.value)).length > 0 || !!periodsRef.value?.editing),
)

function requestLeave(go: () => void = () => void leave()) {
  if (dirty.value) pending.value = go
  else go()
}
function exit() {
  const go = pending.value ?? (() => void leave())
  done.value = true
  pending.value = null
  void overlaysSettled().then(go)
}
function confirmPending() {
  if (commit()) exit()
  else pending.value = null
}

// Le bouton Retour de l'appareil pose la question au lieu de quitter la page.
let release: (() => void) | null = null
watch(dirty, (on) => {
  release?.()
  release = on ? pushOverlay(() => requestLeave()) : null
}, { flush: 'post' })
onUnmounted(() => release?.())
// Les liens du menu, sur ordinateur.
onBeforeRouteLeave((to) => {
  if (!dirty.value) return
  pending.value = () => void router.push(to.fullPath)
  return false
})
</script>

<style scoped>
.medication {
  max-width: 38rem;
}
.save {
  max-width: 38rem;
}
.fill {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 1rem;
  padding: 0.5rem 0.5rem 0.5rem 0.85rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-accent) 12%, var(--color-surface));
  font-size: 0.88rem;
  line-height: 1.4;
}
.fill svg {
  flex-shrink: 0;
  color: var(--color-accent);
}
.fill span {
  flex: 1;
}
.fill button {
  min-height: 2.75rem;
  padding: 0 1rem;
  border: none;
  border-radius: 0.6rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
details {
  border-bottom: 1px solid color-mix(in srgb, var(--color-muted) 20%, transparent);
}
.essentials + details {
  margin-top: 1rem;
}
.fill + details {
  margin-top: 0.5rem;
}
summary {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 4rem;
  list-style: none;
  cursor: pointer;
}
summary::-webkit-details-marker {
  display: none;
}
summary svg {
  flex-shrink: 0;
  color: var(--color-muted);
  transition: transform 0.18s ease;
}
[open] > summary svg {
  transform: rotate(180deg);
}
.summary-text {
  flex: 1;
  min-width: 0;
}
.summary-text strong {
  display: block;
  font-size: 0.98rem;
  font-weight: 600;
}
.preview {
  display: block;
  overflow: hidden;
  color: var(--color-muted);
  font-size: 0.85rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
[open] .preview {
  display: none;
}
.section-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-bottom: 1rem;
}
textarea {
  box-sizing: border-box;
  width: 100%;
  padding: 0.75rem 0.85rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 35%, transparent);
  border-radius: 0.75rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 1rem;
  line-height: 1.45;
  field-sizing: content;
  min-height: 6rem;
  resize: vertical;
}
textarea:focus-visible {
  border-color: var(--color-accent);
  outline: 2px solid color-mix(in srgb, var(--color-accent) 35%, transparent);
}
.official {
  padding: 0.75rem 0.85rem 0.25rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
  font-size: 0.88rem;
  line-height: 1.45;
}
.official p {
  margin: 0;
}
.official button {
  min-height: 2.75rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
details :deep(.periods) {
  margin-bottom: 1rem;
}
details :deep(.periods h3) {
  display: none;
}
.source {
  margin: 1rem 0 0;
  color: var(--color-muted);
  font-size: 0.8rem;
  line-height: 1.45;
}
.source a {
  color: inherit;
}
@media (prefers-reduced-motion: reduce) {
  summary svg { transition: none; }
}
</style>
