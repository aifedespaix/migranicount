<template>
  <MigraineForm v-if="known" :edit-id="editId" @close="leave" />
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import MigraineForm from '../components/MigraineForm/MigraineForm.vue'
import { useLeavePage } from '../composables/useLeavePage'
import { useMigrainesStore } from '../stores/migraines'

// `/crise` : nouvelle crise. `/crise?id=…` : modification.
// L'identifiant reste dans la recherche, que la mesure d'audience n'envoie pas.
const route = useRoute()
const editId = typeof route.query.id === 'string' ? route.query.id : undefined
const leave = useLeavePage(editId ? 'liste' : 'stats')

/** Lien vers une crise supprimée, ou absente de cet appareil : rien à modifier. */
const known = !editId || !!useMigrainesStore().getById(editId)
if (!known) leave()
</script>
