<template>
  <Teleport to="body">
    <Transition name="dialog" appear>
      <div class="dialog-backdrop" @click.self="$emit('dismiss')" @pointerdown.stop @touchstart.stop>
        <div ref="rootRef" class="dialog" role="alertdialog" aria-modal="true" :aria-label="title">
          <h2>{{ title }}</h2>
          <p v-if="message">{{ message }}</p>
          <slot />
          <div class="dialog-actions"><slot name="actions" /></div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useOverlay } from '../composables/useOverlay'

// Question qui attend une réponse : toujours au centre, sur tous les écrans.
// `dismiss` (fond, Échap, Retour) doit toujours être le choix sans conséquence.
defineProps<{ title: string; message?: string }>()
const emit = defineEmits<{ dismiss: [] }>()

const rootRef = ref<HTMLElement | null>(null)
useOverlay(() => emit('dismiss'), rootRef)
</script>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
}
.dialog {
  box-sizing: border-box;
  width: min(90vw, 380px);
  max-height: 90dvh;
  overflow-y: auto;
  padding: 1.5rem;
  border-radius: 1rem;
  background: var(--color-surface);
  color: var(--color-text);
  text-align: left;
}
h2 {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.3;
}
p {
  margin: 0 0 1.25rem;
  color: var(--color-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}
.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.dialog-actions :deep(.app-btn) {
  flex: 1 1 auto;
  min-height: 2.75rem;
}
.dialog-enter-active,
.dialog-leave-active {
  transition: opacity 0.16s ease;
}
.dialog-leave-active {
  pointer-events: none;
}
.dialog-enter-from,
.dialog-leave-to {
  opacity: 0;
}
</style>
