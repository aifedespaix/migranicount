<template>
  <div class="confirm-backdrop">
    <div ref="rootRef" class="confirm-dialog" role="alertdialog" aria-modal="true" :aria-label="title">
      <AppModalCloseBtn style="position:absolute; top:0.5rem; right:0.5rem;" @click="$emit('dismiss')" />
      <h3>{{ title }}</h3>
      <p>{{ message }}</p>
      <slot />
      <div class="confirm-actions">
        <button type="button" class="btn-secondary" @click="$emit('cancel')">{{ cancelLabel }}</button>
        <button type="button" :class="safe ? 'btn-primary' : 'btn-danger'" @click="$emit('confirm')">{{ confirmLabel }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import AppModalCloseBtn from './AppModalCloseBtn.vue'
import { useOverlay } from '../composables/useOverlay'

// `safe` : l'action confirmée ne détruit rien, le bouton n'est donc pas rouge.
defineProps<{ title: string; message: string; confirmLabel: string; cancelLabel: string; safe?: boolean }>()
const emit = defineEmits<{ confirm: []; cancel: []; dismiss: [] }>()

const rootRef = ref<HTMLElement | null>(null)
useOverlay(() => emit('dismiss'), rootRef)
</script>

<style scoped>
.confirm-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 60;
}
.confirm-dialog {
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 0.75rem;
  padding: 1.5rem;
  width: min(90vw, 360px);
  position: relative;
  text-align: left;
}
.confirm-dialog h3 {
  margin: 0 2.25rem 0.5rem 0;
  font-size: 1.05rem;
}
.confirm-dialog p {
  margin: 0 0 1.25rem;
  color: var(--color-muted);
  font-size: 0.9rem;
}
.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}
.btn-secondary,
.btn-primary,
.btn-danger {
  min-height: 2.75rem;
  font: inherit;
  font-size: 0.9rem;
}
.btn-primary {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border: none;
  border-radius: 0.5rem;
  padding: 0.5rem 1rem;
  cursor: pointer;
}
.btn-secondary {
  background: none;
  border: 1px solid var(--color-muted);
  color: var(--color-text);
  border-radius: 0.5rem;
  padding: 0.5rem 1rem;
  cursor: pointer;
}
.btn-danger {
  background: var(--color-danger);
  color: white;
  border: none;
  border-radius: 0.5rem;
  padding: 0.5rem 1rem;
  cursor: pointer;
}
</style>
