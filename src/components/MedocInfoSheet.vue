<template>
  <AppSheet :title="medoc.nom" :subtitle="medoc.heure ? `Pris à ${medoc.heure}` : undefined" @close="$emit('close')">
    <p v-if="medoc.description" class="description">{{ medoc.description }}</p>
    <dl v-if="medoc.posologieParJour || medoc.intervalleHeures">
      <div v-if="medoc.posologieParJour">
        <dt>Posologie</dt>
        <dd>{{ plural(medoc.posologieParJour, 'prise') }} par jour</dd>
      </div>
      <div v-if="medoc.intervalleHeures">
        <dt>Intervalle minimum</dt>
        <dd>{{ medoc.intervalleHeures }} h entre deux prises</dd>
      </div>
    </dl>
    <p v-if="medoc.nomOrigine" class="origin">Noté à l'origine : {{ medoc.nomOrigine }}</p>
    <MedocEffects :nom="medoc.nom" class="effects" />
  </AppSheet>
</template>

<script setup lang="ts">
import AppSheet from './AppSheet.vue'
import MedocEffects from './MedocEffects.vue'
import { plural } from '../utils/text'
import type { MedocPris } from '../types/migraine'

defineProps<{ medoc: MedocPris }>()
defineEmits<{ close: [] }>()
</script>

<style scoped>
.description {
  margin-bottom: 1rem;
  font-size: 0.95rem;
  line-height: 1.5;
}
dl {
  margin: 0;
  padding: 0.25rem 0.9rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
}
.origin {
  margin: 0.75rem 0 0;
  color: var(--color-muted);
  font-size: 0.88rem;
}
.effects {
  margin-top: 1rem;
}
dl > div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.65rem 0;
  font-size: 0.9rem;
}
dl > div + div {
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 20%, transparent);
}
dt {
  color: var(--color-muted);
}
dd {
  margin: 0;
  font-weight: 600;
}
</style>
