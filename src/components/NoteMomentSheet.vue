<template>
  <AppSheet :title="capitalizeFirstLetter(momentLabel(migraine.date, moment))" @close="$emit('close')">
    <div v-if="changing" class="note-block">
      <MomentStrip :date="migraine.date" :moments="moments" :current="moment" label="Moment à noter" @pick="setMoment" />
    </div>
    <button v-else type="button" class="note-change" @click="changing = true">Noter un autre moment</button>

    <div class="note-block">
      <p class="note-label">Intensité</p>
      <IntensityPicker v-model="intensite" compact />
    </div>
    <div v-if="migraine.symptomes.length" class="note-block">
      <p class="note-label">Toujours là ?</p>
      <div class="pill-group note-pills">
        <button
          v-for="s in migraine.symptomes"
          :key="s.id"
          type="button"
          class="pill-btn note-pill"
          :class="{ active: isOn(s) }"
          :aria-pressed="isOn(s)"
          @click="toggle(s)"
        >
          <Check v-if="isOn(s)" :size="15" />
          {{ s.nom }}
        </button>
      </div>
    </div>
    <div class="note-block">
      <p class="note-label">{{ migraine.symptomes.length ? 'Nouveau ?' : 'Symptômes' }}</p>
      <TagPicker v-model="added" :tags="newTags" label="Nouveaux symptômes" placeholder="Un autre symptôme ?" :create="store.add" :limit="6" inline />
    </div>

    <template #footer>
      <AppButton variant="primary" size="lg" @click="save">Enregistrer</AppButton>
    </template>
  </AppSheet>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check } from 'lucide-vue-next'
import AppButton from './AppButton.vue'
import AppSheet from './AppSheet.vue'
import IntensityPicker from './MigraineForm/IntensityPicker.vue'
import MomentStrip from './MigraineForm/MomentStrip.vue'
import TagPicker from './MigraineForm/TagPicker.vue'
import { byUsage } from './MigraineForm/tagOrder'
import { momentLabel, momentsOf, noteMoment, suggestionAt } from '../utils/evolution'
import { capitalizeFirstLetter } from '../utils/text'
import { useMigrainesStore } from '../stores/migraines'
import { useSymptomesStore } from '../stores/symptomes'
import { useToastStore } from '../stores/toast'
import type { CatalogTag, Migraine } from '../types/migraine'

const props = defineProps<{ migraine: Migraine }>()
const emit = defineEmits<{ close: [] }>()
const migraines = useMigrainesStore()
const store = useSymptomesStore()

const moments = momentsOf(props.migraine)
const moment = ref(moments[moments.length - 1])
const changing = ref(false)
const intensite = ref<number | null>(null)
const still = ref<string[]>([])
const added = ref<CatalogTag[]>([])

function setMoment(k: number) {
  moment.value = k
  const before = suggestionAt(props.migraine, k)
  intensite.value = before.intensite
  still.value = before.symptomes
}
setMoment(moment.value)

const history = migraines.migraines
const newTags = computed(() => {
  const known = new Set(props.migraine.symptomes.map((s) => s.id))
  return byUsage(store.symptomes(), history, 'symptomes').filter((t) => !known.has(t.id))
})

const isOn = (s: CatalogTag) => still.value.includes(s.id)
function toggle(s: CatalogTag) {
  still.value = isOn(s) ? still.value.filter((id) => id !== s.id) : [...still.value, s.id]
}

function save() {
  // La crise a pu changer sur un autre appareil depuis l'ouverture.
  const current = migraines.getById(props.migraine.id)
  if (!current) return emit('close')
  const shown = new Set(props.migraine.symptomes.map((s) => s.id))
  const symptomes = [...current.symptomes.filter((s) => isOn(s) || !shown.has(s.id)), ...added.value.filter((t) => !isOn(t))]
  const snapshot: Migraine = JSON.parse(JSON.stringify(current))
  migraines.save({ ...current, ...noteMoment(current, moment.value, { intensite: intensite.value, symptomes }) })
  useToastStore().add({
    type: 'success',
    message: `${capitalizeFirstLetter(momentLabel(current.date, moment.value))} : noté`,
    action: { label: 'Annuler', handler: () => migraines.revertTo(snapshot) },
  })
  emit('close')
}
</script>

<style scoped>
.note-block {
  margin-bottom: 1.1rem;
}
.note-label {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.note-change {
  min-height: 2.75rem;
  margin: -0.75rem 0 0.25rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-size: 0.88rem;
  cursor: pointer;
}
.note-pills {
  margin: 0;
}
.note-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  font-size: 0.95rem;
}
</style>
