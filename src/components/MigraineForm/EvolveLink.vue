<template>
  <button v-if="show" type="button" class="evolve" @click="$emit('evolve')">
    <TrendingUp :size="17" />
    Ça a changé ?
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { TrendingUp } from 'lucide-vue-next'
import { momentsOf } from '../../utils/evolution'
import type { MigraineDraft } from './draft'

const props = defineProps<{ crisis: MigraineDraft }>()
defineEmits<{ evolve: [] }>()

/** Crise en cours, déjà un peu décrite, et passée à un autre moment de la journée. */
const show = computed(() => {
  const m = props.crisis
  if (m.heureFin !== null || m.evolution || (m.intensiteParDefaut && !m.symptomes.length)) return false
  return momentsOf(m).length > 1
})
</script>

<style scoped>
.evolve {
  align-self: center;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  margin: 0.5rem auto;
  padding: 0 1rem;
  border: none;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-size: 0.95rem;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}
</style>
