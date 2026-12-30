<template>
  <TagPicker
    v-model="model.declencheurs"
    :tags="tags"
    label="Déclencheurs"
    placeholder="Un autre déclencheur ?"
    :create="store.register"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import TagPicker from './TagPicker.vue'
import { byUsage } from './tagOrder'
import { useDeclencheursStore } from '../../stores/declencheurs'
import { useMigrainesStore } from '../../stores/migraines'
import type { MigraineDraft } from './draft'

const model = defineModel<MigraineDraft>({ required: true })
const store = useDeclencheursStore()

// Historique figé à l'ouverture : choisir un élément ne doit pas réordonner la liste sous le doigt.
const history = useMigrainesStore().migraines
const tags = computed(() => byUsage(store.tags(), history, 'declencheurs'))
</script>
