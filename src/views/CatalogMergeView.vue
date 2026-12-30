<template>
  <TaskPage :title="title" @back="leave">
    <!-- Choix de ce que l'on garde -->
    <template v-if="current.length > 1">
      <p class="intro">{{ words.keepIntro }}</p>
      <div role="radiogroup" :aria-label="words.keepLabel" class="versions">
        <label v-for="e in current" :key="e.id" class="version" :class="{ selected: keptId === e.id, locked: defaultEntry && !e.isDefault }">
          <input v-model="keptId" type="radio" name="kept" :value="e.id" :disabled="!!defaultEntry" />
          <span class="version-text">
            <strong>{{ e.nom }}</strong>
            <span>{{ crisesLabel(e) }}{{ e.inCatalog ? '' : ', plus dans ton catalogue' }}</span>
          </span>
          <DefaultMark v-if="e.isDefault" />
        </label>
      </div>
      <p v-if="defaultEntry" class="hint">« {{ defaultEntry.nom }} » est fourni par l'appli : c'est lui qui reste.</p>

      <p v-if="doses.length > 1" class="warning" role="note">
        <TriangleAlert :size="18" aria-hidden="true" />
        <span>
          <strong>Doses différentes : {{ doses.join(' et ') }}.</strong>
          Si tu veux suivre ces doses séparément, ne les fusionne pas. Sinon, le nom d'origine reste noté dans la fiche de chaque prise.
        </span>
      </p>

      <p v-else-if="doses.length === 1 && current.some((e) => !dosesOf(e.nom).length)" class="hint">
        La dose n'est écrite que dans un des noms. Le nom d'origine reste noté dans la fiche de chaque prise.
      </p>

      <template v-if="type === 'medoc' && fields.length">
        <h2>Fiche finale</h2>
        <div v-for="f in fields" :key="f.field" class="sheet-row">
          <span class="sheet-label">{{ f.label }}</span>
          <span v-if="f.options.length === 1">{{ f.options[0].text }}</span>
          <span v-else class="options" role="radiogroup" :aria-label="f.label">
            <label v-for="o in f.options" :key="o.text" class="option" :class="{ selected: chosen(f) === o.value }">
              <input type="radio" :name="f.field" :checked="chosen(f) === o.value" @change="choices = { ...choices, [f.field]: o.value }" />
              <span>{{ o.text }}</span>
            </label>
          </span>
        </div>
        <p class="hint">Ce qui manque dans l'un est complété par l'autre.</p>
      </template>

      <p class="impact">{{ impact }}</p>
      <button type="button" class="link-btn" @click="markDifferent">{{ words.different }}</button>
    </template>

    <!-- Vue d'ensemble -->
    <template v-else>
      <div class="types" role="tablist" aria-label="Rubriques du catalogue">
        <button v-for="t in CATALOG_TYPES" :key="t" type="button" role="tab" class="type" :aria-selected="t === type" @click="showType(t)">
          {{ WORDS[t].plural }}<span v-if="store.groups[t].length" class="type-count">{{ store.groups[t].length }}</span>
        </button>
      </div>

      <h2>Proposés par l'appli</h2>
      <p class="intro">
        {{ groups.length ? 'Ces éléments semblent désigner la même chose. Rien ne change sans ton accord.' : 'Rien à signaler ici.' }}
      </p>
      <ul v-if="groups.length" class="rows">
        <li v-for="g in groups" :key="idsOf(g.entries)">
          <button type="button" class="row" @click="open(g.entries)">
            <span class="row-text">
              <strong>{{ g.entries.map((e) => e.nom).join(' · ') }}</strong>
              <span>{{ capitalizeFirstLetter(g.reason) }}</span>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <h2>Choisir moi-même</h2>
      <p class="intro">Coche au moins deux éléments à réunir.</p>
      <ul class="rows">
        <li v-for="e in sorted" :key="e.id">
          <label class="row">
            <input v-model="picked" type="checkbox" :value="e.id" :disabled="!!e.isDefault && pickedDefault !== undefined && pickedDefault !== e.id" />
            <span class="row-text">
              <strong>{{ e.nom }}</strong>
              <span>{{ crisesLabel(e) }}{{ e.inCatalog ? '' : ', plus dans ton catalogue' }}</span>
            </span>
            <DefaultMark v-if="e.isDefault" />
          </label>
        </li>
      </ul>

      <template v-if="history.length">
        <h2>Fusions faites sur cet appareil</h2>
        <ul class="rows">
          <li v-for="r in history" :key="r.id" class="row">
            <span class="row-text">
              <strong>{{ r.after.nom }}</strong>
              <span>remplace {{ r.removed.map((x) => x.item.nom).join(', ') }}</span>
            </span>
            <AppButton variant="muted" ghost class="tall" @click="separate(r)">Séparer</AppButton>
          </li>
        </ul>
      </template>
    </template>

    <template v-if="current.length > 1" #footer>
      <AppButton variant="primary" size="lg" @click="confirm">Fusionner et garder « {{ kept.nom }} »</AppButton>
    </template>
    <template v-else-if="picked.length > 1" #footer>
      <AppButton variant="primary" size="lg" @click="open(entries.filter((e) => picked.includes(e.id)))">
        Comparer ces {{ picked.length }} éléments
      </AppButton>
    </template>
  </TaskPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, TriangleAlert } from 'lucide-vue-next'
import AppButton from '../components/AppButton.vue'
import DefaultMark from '../components/DefaultMark.vue'
import TaskPage from '../components/TaskPage.vue'
import { useLeavePage } from '../composables/useLeavePage'
import { CATALOG_TYPES } from '../lib/catalogMerges'
import { useCatalogMergeStore, type MedocChoices, type MedocField, type MergeEntry } from '../stores/catalogMerge'
import { useMigrainesStore } from '../stores/migraines'
import { useToastStore } from '../stores/toast'
import { dosesOf } from '../utils/catalogDuplicates'
import { capitalizeFirstLetter, plural } from '../utils/text'
import type { MergeRecord } from '../storage/catalogMergesRepository'
import type { MedocFavori } from '../types/migraine'
import type { CatalogType } from '../types/sync'

const WORDS = {
  medoc: {
    plural: 'Médicaments', keepLabel: 'Médicament à garder', different: 'Ce sont des médicaments différents, ne plus proposer',
    keepIntro: 'Quel nom garder ? Les prises des autres lui seront rattachées.',
  },
  symptome: {
    plural: 'Symptômes', keepLabel: 'Symptôme à garder', different: 'Ce sont des symptômes différents, ne plus proposer',
    keepIntro: 'Quel nom garder ? Il remplacera les autres dans toutes les crises.',
  },
  declencheur: {
    plural: 'Déclencheurs', keepLabel: 'Déclencheur à garder', different: 'Ce sont des déclencheurs différents, ne plus proposer',
    keepIntro: 'Quel nom garder ? Il remplacera les autres dans toutes les crises.',
  },
}

// `/fusion?type=medoc` : vue d'ensemble. `/fusion?type=medoc&ids=a,b` : choix pour ces éléments.
const route = useRoute()
const router = useRouter()
const leave = useLeavePage('catalogue')
const store = useCatalogMergeStore()
const migraines = useMigrainesStore()
const toastStore = useToastStore()

const type = computed<CatalogType>(() => CATALOG_TYPES.find((t) => t === route.query.type) ?? 'medoc')
const words = computed(() => WORDS[type.value])
const entries = computed(() => store.entries[type.value])
const groups = computed(() => store.groups[type.value])
const history = computed(() => store.history.filter((r) => r.type === type.value))
const sorted = computed(() => [...entries.value].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')))
const title = computed(() => (current.value.length > 1 ? 'Que veux-tu garder ?' : 'Fusionner des doublons'))

const idsOf = (list: MergeEntry[]) => list.map((e) => e.id).join(',')
const crisesLabel = (e: MergeEntry) => (e.crises ? plural(e.crises, 'crise') : 'aucune crise')

const picked = ref<string[]>([])
const pickedDefault = computed(() => entries.value.find((e) => e.isDefault && picked.value.includes(e.id))?.id)
watch(type, () => { picked.value = [] })

// ─── Choix ──────────────────────────────────────────────────────────────────

/** Le plus renseigné d'abord : c'est lui que l'on propose de garder. */
const richness = (e: MergeEntry) => (e.isDefault ? 1000 : 0) + (e.inCatalog ? 100 : 0) + (e.medoc ? filled(e.medoc) * 10 : 0)
const filled = (m: MedocFavori) =>
  [m.description, m.posologieParJour, m.intervalleHeures, m.expectedEffects, m.sideEffects, m.treatmentPeriods?.length].filter(Boolean).length

const current = computed(() => {
  const ids = String(route.query.ids ?? '').split(',')
  const list = entries.value.filter((e) => ids.includes(e.id))
  // Deux éléments par défaut ne se fusionnent pas.
  if (list.filter((e) => e.isDefault).length > 1) return []
  return list.sort((a, b) => richness(b) - richness(a) || b.crises - a.crises)
})
const defaultEntry = computed(() => current.value.find((e) => e.isDefault))
const keptId = ref('')
const choices = ref<MedocChoices>({})
watch(() => route.query.ids, () => { keptId.value = current.value[0]?.id ?? ''; choices.value = {} }, { immediate: true })
const kept = computed(() => current.value.find((e) => e.id === keptId.value) ?? current.value[0])
const others = computed(() => current.value.filter((e) => e !== kept.value))

const doses = computed(() => (type.value === 'medoc' ? [...new Set(current.value.flatMap((e) => dosesOf(e.nom)))] : []))

const LABELS: [MedocField, string, (v: unknown) => string][] = [
  ['description', 'Description', String],
  ['posologieParJour', 'Prises par jour', String],
  ['intervalleHeures', 'Entre deux prises', (v) => `${v} h`],
  ['isLongTermTreatment', 'Type', (v) => (v ? 'Traitement de fond' : 'Médicament de crise')],
  ['expectedEffects', 'Effets attendus', String],
  ['sideEffects', 'Effets secondaires', String],
]
type FieldRow = { field: MedocField; label: string; options: { value: unknown; text: string }[] }
const fields = computed(() =>
  LABELS.flatMap(([field, label, format]): FieldRow[] => {
    const sheets = [kept.value, ...others.value].flatMap((e) => (e.medoc ? [e.medoc] : []))
    const values = sheets.map((m) => (field === 'isLongTermTreatment' ? !!m[field] : m[field]))
    const known = [...new Set(values.filter((v) => v !== undefined && v !== null && v !== ''))]
    // Le type n'intéresse que s'il faut le départager.
    if (!known.length || (field === 'isLongTermTreatment' && known.length === 1)) return []
    return [{ field, label, options: known.map((value) => ({ value, text: format(value) })) }]
  }),
)
/** Sans choix explicite, la valeur de l'élément gardé, sinon celle du suivant. */
const chosen = (f: FieldRow) => (f.field in choices.value ? choices.value[f.field] : f.options[0].value)

const impact = computed(() => {
  const n = others.value.reduce((sum, e) => sum + e.crises, 0)
  if (n === 0) return 'Aucune crise à modifier : seul le catalogue change.'
  return `Les crises notées avec ${others.value.length > 1 ? 'les autres noms' : `« ${others.value[0].nom} »`} seront mises à jour, et les statistiques recalculées. Tu pourras revenir en arrière.`
})

// ─── Navigation et actions ──────────────────────────────────────────────────

function showType(t: CatalogType) {
  void router.replace({ name: 'fusion', query: { type: t } })
}
function open(list: MergeEntry[]) {
  void router.push({ name: 'fusion', query: { type: type.value, ids: idsOf(list) } })
}

/** Retour à la vue d'ensemble, sans l'empiler une seconde fois. */
async function backToOverview() {
  if (String(window.history.state?.back ?? '').startsWith('/fusion')) {
    await new Promise<void>((done) => {
      const off = router.afterEach(() => { off(); done() })
      router.back()
    })
  } else {
    await router.replace({ name: 'fusion', query: { type: type.value } })
  }
}

async function confirm() {
  // À lire avant de changer de page, qui vide la sélection.
  const [t, k, o] = [type.value, kept.value, others.value]
  const picks = Object.fromEntries(fields.value.map((f) => [f.field, chosen(f)])) as MedocChoices
  await backToOverview()
  const record = store.merge(t, k, o, t === 'medoc' ? picks : {})
  picked.value = []
  toastStore.add({
    type: 'success',
    message: `« ${k.nom} » remplace ${o.map((e) => `« ${e.nom} »`).join(', ')}`,
    action: { label: 'Annuler', handler: () => store.undo(record) },
  })
}

async function markDifferent() {
  const ids = current.value.map((e) => e.id)
  await backToOverview()
  const undo = migraines.keepAllDistinct(ids)
  toastStore.add({ type: 'success', message: 'Éléments gardés séparément', action: { label: 'Annuler', handler: undo } })
}

function separate(r: MergeRecord) {
  store.undo(r)
  toastStore.add({ type: 'success', message: `« ${r.after.nom} » est de nouveau séparé` })
}
</script>

<style scoped>
h2 {
  margin: 1.5rem 0 0.35rem;
  font-size: 1rem;
  font-weight: 600;
}
.intro,
.hint {
  margin: 0 0 0.75rem;
  color: var(--color-muted);
  font-size: 0.88rem;
}
.hint {
  margin-top: 0.6rem;
}
.types {
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
.type {
  flex: 1;
  min-width: 0;
  min-height: 2.75rem;
  padding: 0.35rem;
  border: none;
  border-radius: 0.55rem;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
}
.type[aria-selected='true'] {
  background: var(--color-surface);
  color: var(--color-text);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}
.type-count {
  margin-left: 0.3rem;
  padding: 0 0.4rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-accent) 25%, transparent);
  color: var(--color-text);
  font-size: 0.72rem;
}
.versions {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.version {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.5rem;
  padding: 0.6rem 0.85rem;
  border: 1.5px solid color-mix(in srgb, var(--color-muted) 45%, transparent);
  border-radius: 0.75rem;
  cursor: pointer;
}
.version.selected {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 8%, transparent);
}
.version.locked {
  cursor: default;
}
.version-text,
.row-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  font-size: 0.95rem;
  overflow-wrap: anywhere;
}
.version-text span,
.row-text span {
  color: var(--color-muted);
  font-size: 0.85rem;
}
input[type='radio'],
input[type='checkbox'] {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  accent-color: var(--color-accent);
}
.warning {
  display: flex;
  gap: 0.6rem;
  margin: 1rem 0 0;
  padding: 0.75rem 0.85rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-warning) 15%, transparent);
  font-size: 0.9rem;
}
.warning svg {
  flex-shrink: 0;
  margin-top: 0.1rem;
}
.sheet-row {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.65rem 0;
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
  font-size: 0.92rem;
  overflow-wrap: anywhere;
}
.sheet-label {
  color: var(--color-muted);
  font-size: 0.82rem;
}
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.option {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.75rem;
  box-sizing: border-box;
  padding: 0.45rem 0.85rem;
  border: 1.5px solid color-mix(in srgb, var(--color-muted) 45%, transparent);
  border-radius: 0.7rem;
  cursor: pointer;
}
.option.selected {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 8%, transparent);
}
.impact {
  margin: 1rem 0 0;
  font-size: 0.9rem;
}
.link-btn {
  width: 100%;
  min-height: 2.75rem;
  margin-top: 0.75rem;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.9rem;
  text-decoration: underline;
  text-underline-offset: 0.2rem;
  cursor: pointer;
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows li {
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
}
.row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.5rem;
  box-sizing: border-box;
  padding: 0.5rem 0;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  text-align: left;
}
button.row,
label.row {
  cursor: pointer;
}
.tall {
  min-height: 2.75rem;
}
</style>
