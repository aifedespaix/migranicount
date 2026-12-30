<template>
  <section v-if="med?.source && (!seriousOnly || med.seriousEffects)" class="effects">
    <template v-if="!seriousOnly">
      <h3>Effets secondaires connus</h3>
      <p>{{ med.sideEffects }}.</p>
    </template>
    <p v-if="med.seriousEffects" class="serious">
      <TriangleAlert :size="16" aria-hidden="true" />
      <span><strong>Demander un avis médical sans attendre :</strong> {{ med.seriousEffects }}.</span>
    </p>
    <p v-if="!seriousOnly" class="source">
      Résumé d'après <a :href="med.source.url" target="_blank" rel="noopener noreferrer">{{ med.source.nom }}</a>.
      Il ne remplace ni la notice complète, ni l'avis d'un médecin ou d'un pharmacien.
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { TriangleAlert } from 'lucide-vue-next'
import { referenceFor } from '../lib/molecules'

const props = defineProps<{ nom: string; /** Effets courants et source déjà affichés ailleurs. */ seriousOnly?: boolean }>()
const med = computed(() => referenceFor(props.nom))
</script>

<style scoped>
.effects {
  padding: 0.85rem 0.9rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
  font-size: 0.9rem;
  line-height: 1.45;
}
h3 {
  margin: 0 0 0.35rem;
  font-size: 0.9rem;
}
p {
  margin: 0;
}
.serious {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.6rem;
}
.serious svg {
  flex-shrink: 0;
  margin-top: 0.15rem;
  color: var(--color-warning);
}
.source {
  margin-top: 0.6rem;
  color: var(--color-muted);
  font-size: 0.8rem;
}
a {
  color: inherit;
}
.effects > .serious:first-child {
  margin-top: 0;
}
</style>
