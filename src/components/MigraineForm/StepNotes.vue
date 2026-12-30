<template>
  <div class="step">
    <textarea
      v-model="model.notes"
      rows="6"
      maxlength="500"
      placeholder="Mal dormi la nuit d’avant, longue journée d’écran…"
      class="notes-textarea"
      aria-label="Notes libres"
    ></textarea>
    <p class="char-counter">{{ (model.notes ?? '').length }} / 500</p>
  </div>
</template>

<script setup lang="ts">
import type { MigraineDraft } from './draft'
const model = defineModel<MigraineDraft>({ required: true })
</script>

<style scoped>
.notes-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-muted);
  background: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  /* 16px minimum : évite le zoom automatique d'iOS */
  font-size: 1rem;
  line-height: 1.5;
  resize: none;
  field-sizing: content;
  min-height: 9.5rem;
}
.char-counter {
  text-align: right;
  font-size: 0.8rem;
  color: var(--color-muted);
  margin: 0.25rem 0 0;
}
</style>
