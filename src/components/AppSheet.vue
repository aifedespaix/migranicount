<template>
  <Teleport to="body">
    <div class="sheet-backdrop" :class="{ side }" @click.self="$emit('close')" @pointerdown.stop @touchstart.stop>
      <div ref="rootRef" class="sheet" :class="{ full }" role="dialog" aria-modal="true" :aria-label="title">
        <header class="sheet-header">
          <button v-if="back" type="button" class="sheet-back" aria-label="Retour" @click="$emit('back')">
            <ArrowLeft :size="20" />
          </button>
          <h2>{{ title }}</h2>
          <AppModalCloseBtn @click="$emit('close')" />
        </header>
        <div ref="bodyRef" class="sheet-body"><slot /></div>
        <footer v-if="$slots.footer" class="sheet-footer"><slot name="footer" /></footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ArrowLeft } from 'lucide-vue-next'
import AppModalCloseBtn from './AppModalCloseBtn.vue'
import { useOverlay } from '../composables/useOverlay'

// `full` : plein écran sur mobile. `side` : panneau à droite sur grand écran, la page reste visible.
const props = defineProps<{ title: string; full?: boolean; side?: boolean; back?: boolean }>()
const emit = defineEmits<{ close: []; back: [] }>()

const rootRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
useOverlay(() => (props.back ? emit('back') : emit('close')), rootRef)

defineExpose({ scrollToTop: () => bodyRef.value?.scrollTo({ top: 0 }) })
</script>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
}
.sheet {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-height: 88dvh;
  overflow: hidden;
  border-radius: 1rem 1rem 0 0;
  background: var(--color-surface);
  color: var(--color-text);
  text-align: left;
  animation: sheet-up 0.2s ease;
}
.sheet.full {
  height: 100dvh;
  max-height: none;
  border-radius: 0;
}
@keyframes sheet-up {
  from { transform: translateY(2rem); opacity: 0; }
}
.sheet-header {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
  padding: 0.4rem 0.5rem 0.4rem 1.25rem;
  border-bottom: 1px solid var(--color-bg);
}
.sheet-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-left: -0.9rem;
  border: none;
  background: none;
  color: var(--color-text);
  cursor: pointer;
}
.sheet-header h2 {
  flex: 1;
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-text);
}
.sheet-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1rem 1.25rem;
}
.sheet-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  flex-shrink: 0;
  padding: 0.75rem 1.25rem max(0.75rem, env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-bg);
}
@media (min-width: 768px) {
  .sheet-backdrop { align-items: center; }
  .sheet,
  .sheet.full {
    width: min(92vw, 560px);
    height: auto;
    max-height: calc(100dvh - 4rem);
    border-radius: 1rem;
  }
  .sheet-backdrop.side { justify-content: flex-end; background: rgba(0, 0, 0, 0.25); }
  .side .sheet {
    width: 400px;
    height: 100dvh;
    max-height: none;
    border-radius: 1rem 0 0 1rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sheet { animation: none; }
}
</style>
