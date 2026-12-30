<template>
  <AppSheet
    ref="sheetRef"
    :title="title"
    :back="!!form && !medoc && !nom"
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
    <form v-else id="medoc-form" class="form" @submit.prevent="save">
      <label class="field">
        <span>Nom</span>
        <input v-model="form.nom" class="field-input" required />
      </label>
      <label class="check">
        <input v-model="form.isLongTermTreatment" type="checkbox" />
        Traitement de fond (préventif)
      </label>
      <p class="optional">Le reste est facultatif.</p>
      <label class="field">
        <span>Description</span>
        <input v-model="form.description" class="field-input" />
      </label>
      <div class="pair">
        <label class="field">
          <span>Prises par jour</span>
          <input v-model.number="form.posologieParJour" type="number" min="1" max="24" class="field-input" />
        </label>
        <label class="field">
          <span>Heures entre deux prises</span>
          <input v-model.number="form.intervalleHeures" type="number" min="0.5" max="48" step="0.5" class="field-input" />
        </label>
      </div>
      <label class="field">
        <span>Effets attendus</span>
        <textarea v-model="form.expectedEffects" class="field-input" rows="2" />
      </label>
      <label class="field">
        <span>Effets secondaires</span>
        <textarea v-model="form.sideEffects" class="field-input" rows="2" />
      </label>
      <MedocEffects :nom="form.nom" />

      <TreatmentPeriods v-if="medoc && form.isLongTermTreatment" ref="periodsRef" :medoc-id="medoc.id" />
    </form>

    <template v-if="form" #footer>
      <AppButton v-if="medoc" variant="muted" ghost size="lg" @click="$emit('close')">Annuler</AppButton>
      <AppButton type="submit" form="medoc-form" variant="primary" size="lg" :disabled="!form.nom.trim()">
        {{ medoc ? 'Enregistrer' : 'Ajouter' }}
      </AppButton>
    </template>
  </AppSheet>

  <UnsavedChangesDialog
    v-if="pending"
    :title="medoc ? 'Modifications non enregistrées' : 'Médicament non ajouté'"
    :message="`Tu n'as pas enregistré « ${form?.nom.trim() || 'sans nom'} ».`"
    stay-label="Continuer la saisie"
    :confirm-label="medoc ? 'Enregistrer' : 'Ajouter au catalogue'"
    :discard-label="medoc ? 'Abandonner les modifications' : 'Quitter sans ajouter'"
    @stay="pending = null"
    @confirm="confirmPending"
    @discard="discardPending"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, Plus, Search } from 'lucide-vue-next'
import AppButton from './AppButton.vue'
import AppSheet from './AppSheet.vue'
import MedocEffects from './MedocEffects.vue'
import TreatmentPeriods from './TreatmentPeriods.vue'
import UnsavedChangesDialog from './UnsavedChangesDialog.vue'
import { normalizeSearch, searchMedocs } from './MigraineForm/medocSearch'
import { defaultMedications, type DefaultMedication } from '../data/defaultMedications'
import { useMedocsFavorisStore } from '../stores/medocsFavoris'
import { capitalizeFirstLetter } from '../utils/text'
import type { MedocFavori } from '../types/migraine'

/** `medoc` : modifie ce médicament. `nom` : en crée un en partant de ce nom. Sinon, propose la liste. */
const props = defineProps<{ medoc?: MedocFavori; nom?: string }>()
const emit = defineEmits<{ close: []; added: [nom: string] }>()

const store = useMedocsFavorisStore()
const sheetRef = ref<InstanceType<typeof AppSheet> | null>(null)
const periodsRef = ref<InstanceType<typeof TreatmentPeriods> | null>(null)

function toForm(m: Partial<MedocFavori> & { nom: string }) {
  return {
    nom: m.nom,
    description: m.description ?? '',
    // Un champ numérique vidé vaut '' et non undefined.
    posologieParJour: m.posologieParJour as number | '' | undefined,
    intervalleHeures: m.intervalleHeures as number | '' | undefined,
    isLongTermTreatment: m.isLongTermTreatment ?? false,
    expectedEffects: m.expectedEffects ?? '',
    sideEffects: m.sideEffects ?? '',
  }
}

const form = ref(
  props.medoc ? toForm(props.medoc) : props.nom ? toForm({ nom: capitalizeFirstLetter(props.nom.trim()) }) : null,
)
const initial = ref(JSON.stringify(form.value))

const title = computed(() => {
  if (props.medoc) return 'Modifier le médicament'
  return form.value ? 'Nouveau médicament' : 'Ajouter un médicament'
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

function startForm(m: Parameters<typeof toForm>[0]) {
  form.value = toForm(m)
  initial.value = JSON.stringify(form.value)
  sheetRef.value?.scrollToTop()
}
function startFromProposal(m: DefaultMedication) {
  startForm(m)
}
function startFromName(nom: string) {
  startForm({ nom: capitalizeFirstLetter(nom.trim()) })
}
function backToList() {
  form.value = null
}

// ─── Enregistrement ─────────────────────────────────────────────────────────

function save() {
  const f = form.value
  const nom = capitalizeFirstLetter(f?.nom.trim() ?? '')
  // Une période laissée ouverte s'enregistre aussi ; si elle est incorrecte, la fiche reste ouverte.
  if (!f || !nom || periodsRef.value?.commit() === false) return
  const details = {
    isLongTermTreatment: f.isLongTermTreatment,
    sideEffects: f.sideEffects,
    expectedEffects: f.expectedEffects,
  }
  const posologieParJour = f.posologieParJour || undefined
  const intervalleHeures = f.intervalleHeures || undefined
  if (props.medoc) {
    const { id } = props.medoc
    if (nom !== props.medoc.nom) store.renameMedoc(id, nom)
    store.updateDescription(id, f.description)
    store.updatePosologie(id, posologieParJour, intervalleHeures)
    store.updateDetails(id, {
      ...details,
      sideEffects: f.sideEffects || undefined,
      expectedEffects: f.expectedEffects || undefined,
    })
  } else {
    store.addFromDefault({ nom, description: f.description, posologieParJour, intervalleHeures, ...details })
    emit('added', nom)
  }
  emit('close')
}

// ─── Protection contre la perte de saisie ───────────────────────────────────

const pending = ref<(() => void) | null>(null)

function guard(action: () => void) {
  const dirty = form.value && (JSON.stringify(form.value) !== initial.value || periodsRef.value?.editing)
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
  font-size: 0.82rem;
  color: var(--color-muted);
}
.empty {
  padding: 1rem 0;
  font-size: 0.9rem;
  color: var(--color-muted);
}
.form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.field {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.3rem;
  min-width: 0;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.pair {
  display: flex;
  gap: 0.75rem;
}
.optional {
  font-size: 0.85rem;
  color: var(--color-muted);
}
.check {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.75rem;
  font-size: 0.95rem;
  cursor: pointer;
}
.check input {
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  accent-color: var(--color-accent);
}
</style>
