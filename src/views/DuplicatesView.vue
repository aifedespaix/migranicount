<template>
  <TaskPage :title="current ? 'Quelle version garder ?' : 'Crises en double'" @back="leave">
    <!-- Comparaison d'un groupe -->
    <template v-if="current">
      <p class="lead">
        <strong>{{ formatDateWithYear(current[0].date) }}</strong>
        <span>{{ reason }}</span>
      </p>

      <p v-if="common.length" class="common">
        <span class="common-title">Identique partout</span>
        {{ common.map(([label, value]) => `${label.toLowerCase()} : ${value}`).join(' · ') }}
      </p>

      <div role="radiogroup" aria-label="Version à garder" class="versions">
        <label
          v-for="(v, i) in versions"
          :key="v.migraine.id"
          class="version"
          :class="{ selected: keptId === v.migraine.id }"
        >
          <span class="version-head">
            <input v-model="keptId" type="radio" name="version" :value="v.migraine.id" />
            <span class="version-title">Version {{ i + 1 }}</span>
            <span v-if="i === 0 && versions.length > 1" class="tag">La plus complète</span>
            <span v-if="v.count > 1" class="tag muted">{{ v.count }} copies identiques</span>
          </span>
          <span v-for="label in differing" :key="label" class="row">
            <span class="row-label">{{ label }}</span>
            <span :class="{ missing: !details[i][label] }">{{ details[i][label] || 'non renseigné' }}</span>
          </span>
          <span class="row-date">Modifiée le {{ formatDateTime(v.migraine.updatedAt) }}</span>
        </label>
      </div>

      <label v-if="extras.length" class="complete">
        <input v-model="complete" type="checkbox" />
        <span>
          <strong>Y ajouter ce que les autres ont en plus</strong>
          <span class="complete-detail">{{ extras.join(', ') }}</span>
        </span>
      </label>

      <button type="button" class="link-btn" @click="markDifferent">
        Ce sont des crises différentes, tout garder
      </button>
    </template>

    <!-- Vue d'ensemble -->
    <template v-else>
      <p v-if="!store.duplicates.length" class="intro">Plus aucune crise en double.</p>
      <template v-else>
        <p class="intro">Choisis une crise pour comparer ses copies et garder la bonne. Rien n'est retiré sans ton accord.</p>
        <ul class="groups">
          <li v-for="g in store.duplicates" :key="keyOf(g)">
            <button type="button" class="group" @click="openGroup(g)">
              <span class="group-text">
                <strong>{{ formatDateWithYear(g[0].date) }}, {{ g[0].heureDebut }}</strong>
                <span>{{ g.length }} copies, {{ mergeCopies(g) ? 'sans contradiction' : 'à départager' }}</span>
              </span>
              <ChevronRight :size="18" />
            </button>
          </li>
        </ul>
        <div v-if="mergeable.length > 1" class="bulk">
          <p>
            {{ mergeable.length }} de ces crises ont des copies qui ne se contredisent pas. Tu peux les regrouper
            d'un coup : prises, symptômes, notes et heure de fin de toutes les copies sont conservés.
          </p>
          <AppButton variant="primary" ghost size="lg" class="tall" @click="mergeAll">
            Regrouper ces {{ mergeable.length }} crises
          </AppButton>
        </div>
      </template>

      <section v-if="store.removedCopies.length" class="removed">
        <h3>Copies retirées</h3>
        <p class="intro">Gardées sur cet appareil, au cas où tu changerais d'avis.</p>
        <ul class="groups">
          <li v-for="e in store.removedCopies" :key="e.id" class="removed-row">
            <span class="group-text">
              <strong>{{ formatDateWithYear(e.copies[0].date) }}, {{ e.copies[0].heureDebut }}</strong>
              <span>{{ plural(e.copies.length, 'copie retirée', 'copies retirées') }} le {{ formatDateTime(e.removedAt) }}</span>
            </span>
            <AppButton variant="muted" ghost class="tall" @click="recover(e)">Récupérer</AppButton>
          </li>
        </ul>
      </section>
    </template>

    <template v-if="current" #footer>
      <AppButton v-if="store.duplicates.length > 1" variant="muted" ghost size="lg" class="tall" @click="next(current)">
        Passer
      </AppButton>
      <AppButton variant="primary" size="lg" class="tall main" @click="keep">
        Garder la version {{ keptIndex + 1 }}
      </AppButton>
    </template>
  </TaskPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import AppButton from '../components/AppButton.vue'
import TaskPage from '../components/TaskPage.vue'
import { useLeavePage } from '../composables/useLeavePage'
import { useMigrainesStore } from '../stores/migraines'
import { useToastStore } from '../stores/toast'
import { additions, completeFrom, copyVersions, describeCopy, mergeCopies, type DuplicateGroup } from '../utils/duplicates'
import { formatDateFr, formatDateWithYear, formatDuration, toISODate } from '../utils/date'
import { plural } from '../utils/text'
import type { RemovedCopies } from '../storage/duplicatesRepository'
import type { Migraine } from '../types/migraine'

// `/doublons` : vue d'ensemble. `/doublons?id=…` : comparaison du groupe qui contient cette crise.
const route = useRoute()
const router = useRouter()
const leave = useLeavePage('liste')
const store = useMigrainesStore()
const toastStore = useToastStore()

const keyOf = (g: Migraine[]) => g.map((m) => m.id).sort().join('|')

const current = computed(() => store.duplicates.find((g) => g.some((m) => m.id === route.query.id)) ?? null)
const versions = computed(() => (current.value ? copyVersions(current.value) : []))
const details = computed(() => versions.value.map((v) => describeCopy(v.migraine)))
const labels = computed(() => Object.keys(details.value[0] ?? {}))
const differing = computed(() => labels.value.filter((l) => details.value.some((d) => d[l] !== details.value[0][l])))
const common = computed(() =>
  Object.entries(details.value[0] ?? {}).filter(([l, value]) => value && !differing.value.includes(l)),
)

const reason = computed(() => {
  const starts = current.value!.map((m) => new Date(`${m.date}T${m.heureDebut}:00`).getTime())
  const gap = Math.round((Math.max(...starts) - Math.min(...starts)) / 60_000)
  const copies = `${current.value!.length} copies`
  return gap === 0 ? `${copies}, même heure de début` : `${copies}, débuts à ${formatDuration(gap)} d'écart`
})

// La page est remontée à chaque groupe : la version la plus complète y est proposée d'abord.
const keptId = ref(versions.value[0]?.migraine.id ?? '')
const complete = ref(true)

const keptIndex = computed(() => Math.max(0, versions.value.findIndex((v) => v.migraine.id === keptId.value)))
const kept = computed(() => versions.value[keptIndex.value]?.migraine)
const completed = computed(() =>
  completeFrom(kept.value, current.value!.filter((m) => m.id !== kept.value.id)),
)
const extras = computed(() => (current.value && kept.value ? additions(kept.value, completed.value) : []))

const mergeable = computed(() =>
  store.duplicates.flatMap((g): DuplicateGroup[] => {
    const merged = mergeCopies(g)
    return merged ? [{ merged, originals: g }] : []
  }),
)

function openGroup(g: Migraine[]) {
  void router.push({ name: 'doublons', query: { id: g[0].id } })
}

/** Groupe suivant, ou vue d'ensemble s'il n'y en a pas d'autre. À appeler avant de modifier la liste. */
async function next(from: Migraine[]) {
  const all = store.duplicates
  const i = all.findIndex((g) => keyOf(g) === keyOf(from))
  const following = all[i + 1] ?? (i > 0 ? all[0] : undefined)
  if (following) {
    await router.replace({ name: 'doublons', query: { id: following[0].id } })
  } else if (history.state?.back === '/doublons') {
    // Venu de la vue d'ensemble : y revenir, plutôt que de l'empiler une seconde fois.
    await new Promise<void>((done) => {
      const off = router.afterEach(() => { off(); done() })
      router.back()
    })
  } else {
    await router.replace({ name: 'doublons' })
  }
}

function apply(groups: DuplicateGroup[], message: string) {
  const undo = store.mergeDuplicates(groups)
  toastStore.add({ type: 'success', message, action: { label: 'Annuler', handler: undo } })
}

async function keep() {
  const originals = current.value!
  const merged = complete.value ? completed.value : kept.value
  await next(originals)
  apply([{ merged, originals }], `Une seule crise gardée, ${plural(originals.length - 1, 'copie retirée', 'copies retirées')}`)
}

function mergeAll() {
  const groups = mergeable.value
  apply(groups, plural(groups.length, 'crise regroupée', 'crises regroupées'))
}

async function markDifferent() {
  const group = current.value!
  await next(group)
  const undo = store.keepAllDistinct(group.map((m) => m.id))
  toastStore.add({ type: 'success', message: 'Crises gardées séparément', action: { label: 'Annuler', handler: undo } })
}

function recover(entry: RemovedCopies) {
  store.recoverCopies(entry)
  toastStore.add({ type: 'success', message: plural(entry.copies.length, 'copie récupérée', 'copies récupérées') })
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'date inconnue'
  return `${formatDateFr(toISODate(d))} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
}
</script>

<style scoped>
.lead {
  display: flex;
  flex-direction: column;
  margin-bottom: 0.9rem;
}
.lead span,
.intro,
.bulk p,
.group-text span,
.complete-detail {
  color: var(--color-muted);
  font-size: 0.88rem;
}
.intro {
  margin-bottom: 0.9rem;
}
.common {
  margin-bottom: 0.9rem;
  padding: 0.65rem 0.85rem;
  border-radius: 0.6rem;
  background: var(--color-bg);
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}
.common-title {
  display: block;
  color: var(--color-muted);
}
.versions {
  display: grid;
  /* Côte à côte dès que la place le permet : la comparaison se fait d'un regard. */
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  align-items: start;
  gap: 0.75rem;
}
.version {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.75rem 0.85rem;
  border: 1.5px solid color-mix(in srgb, var(--color-muted) 45%, transparent);
  border-radius: 0.75rem;
  font-size: 0.9rem;
  cursor: pointer;
}
.version.selected {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 8%, transparent);
}
.version-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-height: 1.75rem;
}
.version-title {
  font-weight: 600;
}
input[type='radio'],
input[type='checkbox'] {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  accent-color: var(--color-accent);
}
.tag {
  padding: 0.1rem 0.55rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-accent) 18%, transparent);
  font-size: 0.75rem;
}
.tag.muted {
  background: var(--color-bg);
}
.row {
  display: grid;
  grid-template-columns: 6.5rem 1fr;
  gap: 0.5rem;
  overflow-wrap: anywhere;
}
.row-label,
.row-date,
.missing {
  color: var(--color-muted);
}
.row-date {
  font-size: 0.78rem;
}
.complete {
  display: flex;
  gap: 0.75rem;
  margin-top: 1rem;
  padding: 0.75rem 0.85rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
  font-size: 0.9rem;
  cursor: pointer;
}
.complete-detail {
  display: block;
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
.groups li {
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
}
.group,
.removed-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.5rem;
  padding: 0.5rem 0;
}
.group {
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.group-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  font-size: 0.95rem;
}
.bulk {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 1rem;
  padding: 0.85rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
}
.removed {
  margin-top: 1.75rem;
}
.removed h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}
.tall {
  min-height: 2.75rem;
}
.main {
  flex: 1;
}
</style>
