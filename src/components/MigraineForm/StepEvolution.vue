<template>
  <div class="step evolution">
    <section class="evo-block">
      <h3 class="evo-title">Intensité</h3>
      <MomentStrip
        :date="model.date"
        :moments="moments"
        :values="evolution.intensites"
        :current="editing"
        label="Intensité par moment"
        @pick="editing = editing === $event ? null : $event"
      />
      <div v-if="editing !== null" class="evo-edit">
        <span class="evo-edit-title">{{ capitalizeFirstLetter(momentLabel(model.date, editing)) }}</span>
        <IntensityPicker v-model="level" compact :label="`Intensité, ${momentLabel(model.date, editing)}`" @picked="goOn" />
      </div>
      <p v-else class="evo-hint">Appuie sur une case pour la noter.</p>
    </section>

    <section class="evo-block">
      <h3 class="evo-title">Symptômes</h3>
      <div ref="cardsRef" class="evo-cards">
        <div v-for="s in model.symptomes" :key="s.id" class="evo-card">
          <div class="evo-card-head">
            <span class="evo-name">{{ s.nom }}</span>
            <button type="button" class="evo-remove" :aria-label="`Retirer ${s.nom}`" @click="remove(s.id)"><X :size="17" /></button>
          </div>
          <div class="evo-choice" role="radiogroup" :aria-label="`Quand : ${s.nom}`">
            <button type="button" role="radio" :aria-checked="!evolution.symptomes[s.id]" :class="{ active: !evolution.symptomes[s.id] }" @click="limit(s.id, null)">Toute la crise</button>
            <button type="button" role="radio" :aria-checked="!!evolution.symptomes[s.id]" :class="{ active: evolution.symptomes[s.id] }" @click="limit(s.id, evolution.symptomes[s.id] ?? [])">À certains moments</button>
          </div>
          <MomentStrip
            v-if="evolution.symptomes[s.id]"
            :date="model.date"
            :moments="moments"
            :selected="evolution.symptomes[s.id]"
            :label="`Moments avec ${s.nom}`"
            @pick="toggle(s.id, $event)"
          />
          <p v-if="evolution.symptomes[s.id]?.length === 0" class="evo-hint">Appuie sur les moments où tu l’as eu.</p>
        </div>
      </div>
      <TagPicker
        :model-value="model.symptomes"
        :tags="tags"
        label="Symptômes"
        placeholder="Un autre symptôme ?"
        :create="store.add"
        hide-selected
        :limit="8"
        inline
        @update:model-value="choose"
      />
    </section>
    <ActivityQuestion v-model="model.activitesArretees" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { X } from 'lucide-vue-next'
import ActivityQuestion from '../ActivityQuestion.vue'
import IntensityPicker from './IntensityPicker.vue'
import MomentStrip from './MomentStrip.vue'
import TagPicker from './TagPicker.vue'
import { byUsage } from './tagOrder'
import { evolutionOf, momentLabel, momentsOf, overallIntensity } from '../../utils/evolution'
import { capitalizeFirstLetter } from '../../utils/text'
import { useMigrainesStore } from '../../stores/migraines'
import { useSymptomesStore } from '../../stores/symptomes'
import type { CatalogTag, Evolution } from '../../types/migraine'
import type { MigraineDraft } from './draft'

const model = defineModel<MigraineDraft>({ required: true })
const store = useSymptomesStore()
const history = useMigrainesStore().migraines
const tags = computed(() => byUsage(store.symptomes(), history, 'symptomes'))

const moments = computed(() => momentsOf(model.value))
const evolution = computed(() => evolutionOf(model.value))

function change(edit: (e: Evolution) => void) {
  const next = evolutionOf(model.value)
  edit(next)
  model.value.evolution = next
  Object.assign(model.value, overallIntensity(model.value))
}

// ─── Intensité ──────────────────────────────────────────────────────────────

/** Crise en cours : c'est le moment présent qu'on vient noter. */
const editing = ref<number | null>(model.value.heureFin === null ? moments.value[moments.value.length - 1] : null)
const level = computed<number | null>({
  get: () => (editing.value === null ? null : (evolution.value.intensites[editing.value] ?? null)),
  set: (n) => change((e) => {
    if (n === null) delete e.intensites[editing.value!]
    else e.intensites[editing.value!] = n
  }),
})

/** Passe à la case suivante si elle est vide : toute la crise se note sans rouvrir chaque case. */
function goOn(n: number | null) {
  if (n === null) return
  const next = moments.value[moments.value.indexOf(editing.value!) + 1]
  editing.value = next !== undefined && evolution.value.intensites[next] === undefined ? next : null
}

// ─── Symptômes ──────────────────────────────────────────────────────────────

const cardsRef = ref<HTMLElement | null>(null)

/** Le symptôme choisi s'ajoute au-dessus : la liste reste sous le doigt pour en choisir un autre. */
async function choose(selected: CatalogTag[]) {
  const pane = cardsRef.value?.closest('.step-pane')
  const before = cardsRef.value?.offsetHeight ?? 0
  model.value.symptomes = selected
  await nextTick()
  if (pane) pane.scrollTop += (cardsRef.value?.offsetHeight ?? 0) - before
}

function remove(id: string) {
  model.value.symptomes = model.value.symptomes.filter((s) => s.id !== id)
  if (model.value.evolution?.symptomes[id]) limit(id, null)
}

function limit(id: string, list: number[] | null) {
  change((e) => {
    if (list) e.symptomes[id] = list
    else delete e.symptomes[id]
  })
}

function toggle(id: string, k: number) {
  const list = evolution.value.symptomes[id] ?? []
  limit(id, list.includes(k) ? list.filter((x) => x !== k) : [...list, k].sort((a, b) => a - b))
}
</script>

<style scoped>
.evolution {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.evo-title {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  font-weight: 600;
}
.evo-hint {
  margin: 0.5rem 0 0;
  font-size: 0.8rem;
  color: var(--color-muted);
}
.evo-edit {
  margin-top: 0.75rem;
}
.evo-edit-title {
  display: block;
  margin-bottom: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
}
.evo-cards {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.evo-cards:not(:empty) {
  padding-bottom: 0.75rem;
}
.evo-card {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.2rem 0.7rem 0.7rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
  border-radius: 0.8rem;
  background: var(--color-bg);
}
.evo-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: -0.4rem;
}
.evo-name {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.evo-remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-right: -0.6rem;
  border: none;
  background: none;
  color: var(--color-muted);
  cursor: pointer;
}
.evo-choice {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.2rem;
  padding: 0.2rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 30%, transparent);
  border-radius: 0.65rem;
  background: var(--color-surface);
}
.evo-choice button {
  min-height: 2.6rem;
  padding: 0 0.3rem;
  border: none;
  border-radius: 0.5rem;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: 0.88rem;
  cursor: pointer;
}
.evo-choice .active {
  background: color-mix(in srgb, var(--color-accent) 18%, transparent);
  color: var(--color-text);
  font-weight: 600;
}
</style>
