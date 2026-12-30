<template>
  <TagPicker
    v-model="model.symptomes"
    :tags="tags"
    label="Symptômes"
    placeholder="Un autre symptôme ?"
    :create="store.add"
  >
    <EvolveLink :crisis="model" @evolve="$emit('evolve')" />
  </TagPicker>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import TagPicker from './TagPicker.vue'
import EvolveLink from './EvolveLink.vue'
import { byUsage } from './tagOrder'
import { useSymptomesStore } from '../../stores/symptomes'
import { useMigrainesStore } from '../../stores/migraines'
import type { MigraineDraft } from './draft'

defineEmits<{ evolve: [] }>()
const model = defineModel<MigraineDraft>({ required: true })
const store = useSymptomesStore()

// Historique figé à l'ouverture : choisir un élément ne doit pas réordonner la liste sous le doigt.
const history = useMigrainesStore().migraines
const tags = computed(() => byUsage(store.symptomes(), history, 'symptomes'))
</script>
