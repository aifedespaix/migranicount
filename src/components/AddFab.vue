<template>
  <button
    type="button"
    class="fab"
    :class="{ 'fab--resume': hasDraft }"
    :aria-label="hasDraft ? 'Reprendre la saisie de la crise' : 'Ajouter une crise'"
    @click="$emit('add')"
  >
    <component :is="hasDraft ? PencilLine : Plus" :size="hasDraft ? 20 : 26" aria-hidden="true" />
    <span v-if="hasDraft">Reprendre</span>
  </button>
</template>

<script setup lang="ts">
import { PencilLine, Plus } from 'lucide-vue-next'

defineProps<{ hasDraft?: boolean }>()
defineEmits<{ add: [] }>()
</script>

<style scoped>
.fab {
  position: fixed;
  right: 1rem;
  bottom: calc(var(--bottom-nav-h) + 1rem);
  z-index: 10;
  min-width: 3.5rem;
  height: 3.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0;
  border: none;
  border-radius: 1.1rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font: inherit;
  font-size: 0.95rem;
  font-weight: 600;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  transition: transform 0.12s ease;
}
.fab--resume {
  padding: 0 1.1rem;
}
.fab:active {
  transform: scale(0.95);
}
.fab:focus-visible {
  outline: 3px solid var(--color-text);
  outline-offset: 2px;
}
@media (min-width: 768px) {
  .fab { display: none; }
}
</style>
