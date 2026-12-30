<template>
  <AppSheet
    ref="sheetRef"
    :title="title"
    :back="!!form && !nom"
    @back="guard(backToList)"
    @close="guard(() => $emit('close'))"
  >
    <!-- Choix dans les médicaments proposés, ou création à partir du nom cherché -->
    <template v-if="!form">
      <div class="search">
        <Search :size="18" aria-hidden="true" />
        <input
          v-model="query"
          type="search"
          class="field-input"
          placeholder="Chercher ou saisir un nom"
          aria-label="Chercher ou saisir un nom de médicament"
          autocomplete="off"
          @keydown.enter.prevent="results.canCreate && startFromName(query)"
        />
      </div>
      <button v-if="results.canCreate" type="button" class="proposal create" @click="startFromName(query)">
        <span class="proposal-text"><strong>Créer « {{ capitalizeFirstLetter(query.trim()) }} »</strong></span>
        <Plus :size="18" aria-hidden="true" />
      </button>
      <section v-for="g in groups" :key="g.title">
        <h3>{{ g.title }}</h3>
        <ul>
          <li v-for="m in g.items" :key="m.nom">
            <button type="button" class="proposal" @click="startFromProposal(m)">
              <span class="proposal-text">
                <strong>{{ m.nom }}</strong>
                <span>{{ m.description }}</span>
              </span>
              <ChevronRight :size="18" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>
      <p v-if="!groups.length && !results.canCreate" class="empty">
        {{ query.trim() ? 'Ce médicament est déjà dans ton catalogue.' : 'Tous les médicaments proposés sont déjà dans ton catalogue.' }}
      </p>
    </template>

    <!-- Fiche -->
    <form v-else id="medoc-form" @submit.prevent="save">
      <MedocEssentials v-model="form" />
      <p class="later">{{ later }}</p>
    </form>

    <template v-if="form" #footer>
      <AppButton type="submit" form="medoc-form" variant="primary" size="lg" :disabled="!form.nom.trim()">
        Ajouter
      </AppButton>
    </template>
  </AppSheet>

  <UnsavedChangesDialog
    v-if="pending"
    title="Médicament non ajouté"
    :message="`Tu n'as pas enregistré « ${form?.nom.trim() || 'sans nom'} ».`"
    stay-label="Continuer la saisie"
    confirm-label="Ajouter au catalogue"
    discard-label="Quitter sans ajouter"
    @stay="pending = null"
    @confirm="confirmPending"
    @discard="discardPending"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronRight, Plus, Search } from 'lucide-vue-next'
import AppButton from './AppButton.vue'
import AppSheet from './AppSheet.vue'
import MedocEssentials from './MedocEssentials.vue'
import UnsavedChangesDialog from './UnsavedChangesDialog.vue'
import { normalizeSearch, searchMedocs } from './MigraineForm/medocSearch'
import { defaultMedications, type DefaultMedication } from '../data/defaultMedications'
import { referenceValues } from '../lib/medocReference'
import { referenceFor } from '../lib/molecules'
import { useMedocsFavorisStore } from '../stores/medocsFavoris'
import { toMedocForm, type MedocForm } from '../utils/medocForm'
import { capitalizeFirstLetter } from '../utils/text'

/** Ajout au catalogue, avec l'essentiel seulement ; le reste se modifie sur la page `/medicament`.
 *  `nom` : part de ce nom. Sinon, propose la liste. */
const props = defineProps<{ nom?: string }>()
const emit = defineEmits<{ close: []; added: [nom: string] }>()

const store = useMedocsFavorisStore()
const sheetRef = ref<InstanceType<typeof AppSheet> | null>(null)

/** Fiche neuve, remplie avec les informations officielles si le médicament est reconnu. */
const newForm = (nom: string): MedocForm =>
  toMedocForm({ nom, isLongTermTreatment: referenceFor(nom)?.isLongTermTreatment, ...referenceValues(nom) })

const form = ref(props.nom ? newForm(capitalizeFirstLetter(props.nom.trim())) : null)
const initial = ref(JSON.stringify(form.value))

const title = computed(() => (form.value ? 'Nouveau médicament' : 'Ajouter un médicament'))
const later = computed(() =>
  form.value?.description
    ? 'La description et les effets sont déjà remplis avec les informations officielles. Tu pourras les relire et les changer dans le catalogue.'
    : 'Seul le nom est nécessaire. La description et les effets se notent plus tard, dans le catalogue.',
)
// Le nom change : ce qui venait de l'ancien nom suit, ce qui a été saisi reste.
watch(() => form.value?.nom, (nom, old) => {
  const f = form.value
  if (!f || !nom || !old) return
  const [before, after] = [newForm(old), newForm(nom)]
  for (const k of Object.keys(after) as (keyof MedocForm)[]) {
    if (k !== 'nom' && f[k] === before[k]) Object.assign(f, { [k]: after[k] })
  }
})

// ─── Choix ──────────────────────────────────────────────────────────────────

const query = ref('')
const results = computed(() => searchMedocs(query.value, store.favoris, defaultMedications))
const groups = computed(() => {
  const owned = new Set(store.favoris.map((f) => normalizeSearch(f.nom)))
  const q = normalizeSearch(query.value)
  const items = defaultMedications.filter(
    (m) =>
      !owned.has(normalizeSearch(m.nom)) &&
      (normalizeSearch(m.nom).includes(q) || normalizeSearch(m.description).includes(q)),
  )
  return [
    { title: 'Médicaments de crise', items: items.filter((m) => !m.isLongTermTreatment) },
    { title: 'Traitements de fond', items: items.filter((m) => m.isLongTermTreatment) },
  ].filter((g) => g.items.length)
})

function start(nom: string) {
  form.value = newForm(nom)
  initial.value = JSON.stringify(form.value)
  sheetRef.value?.scrollToTop()
}
function startFromProposal(m: DefaultMedication) {
  start(m.nom)
}
function startFromName(nom: string) {
  start(capitalizeFirstLetter(nom.trim()))
}
function backToList() {
  form.value = null
}

// ─── Enregistrement ─────────────────────────────────────────────────────────

function save() {
  const f = form.value
  const nom = capitalizeFirstLetter(f?.nom.trim() ?? '')
  if (!f || !nom) return
  store.addFromDefault({
    ...f,
    nom,
    posologieParJour: f.posologieParJour || undefined,
    intervalleHeures: f.intervalleHeures || undefined,
  })
  emit('added', nom)
  emit('close')
}

// ─── Protection contre la perte de saisie ───────────────────────────────────

const pending = ref<(() => void) | null>(null)

function guard(action: () => void) {
  const dirty = form.value && JSON.stringify(form.value) !== initial.value
  if (dirty) pending.value = action
  else action()
}
function confirmPending() {
  pending.value = null
  save()
}
function discardPending() {
  const action = pending.value
  pending.value = null
  action?.()
}
</script>

<style scoped>
.search {
  position: sticky;
  top: -1rem;
  z-index: 1;
  margin: -1rem 0 0;
  padding: 1rem 0 0.5rem;
  background: var(--color-surface);
}
.search svg {
  position: absolute;
  top: 1.9rem;
  left: 0.75rem;
  color: var(--color-muted);
  pointer-events: none;
}
.search .field-input {
  padding-left: 2.4rem;
}
h3 {
  margin: 1rem 0 0.25rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-muted);
}
.proposal {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.5rem 0;
  border: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-muted) 18%, transparent);
  background: none;
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.proposal svg {
  flex-shrink: 0;
  color: var(--color-muted);
}
.proposal.create svg {
  color: var(--color-accent);
}
.proposal-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}
.proposal-text strong {
  font-size: 0.95rem;
  font-weight: 600;
}
.proposal-text span {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 0.82rem;
  color: var(--color-muted);
}
.empty {
  padding: 1rem 0;
  font-size: 0.9rem;
  color: var(--color-muted);
}
.later {
  margin: 1rem 0 0;
  color: var(--color-muted);
  font-size: 0.85rem;
  line-height: 1.4;
}
</style>
