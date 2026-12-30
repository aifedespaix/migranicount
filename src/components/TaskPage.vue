<template>
  <div ref="rootRef" class="task" :class="{ 'task--nav': $slots.nav }" tabindex="-1">
    <header class="task-header">
      <button type="button" class="task-back" :aria-label="backLabel" :title="backLabel" @click="$emit('back')">
        <ArrowLeft :size="22" />
      </button>
      <h1>{{ title }}</h1>
      <slot name="header" />
    </header>
    <div v-if="$slots.nav" class="task-nav"><slot name="nav" /></div>
    <!-- `fill` : le contenu gère lui-même son défilement. -->
    <div class="task-body" :class="{ 'task-body--fill': fill }"><slot /></div>
    <footer v-if="$slots.footer" class="task-footer"><slot name="footer" /></footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ArrowLeft } from 'lucide-vue-next'

// Page d'une tâche en plusieurs étapes : voir docs/ux/pages-et-fenetres.md.
// Mobile : plein écran, sans barre du bas. PC : dans la coquille, `nav` passe à gauche du contenu.
withDefaults(defineProps<{ title: string; backLabel?: string; fill?: boolean }>(), { backLabel: 'Retour' })
defineEmits<{ back: [] }>()

const rootRef = ref<HTMLElement | null>(null)
onMounted(() => rootRef.value?.focus({ preventScroll: true }))
</script>

<style scoped>
.task {
  /* Même colonne que les autres pages. L'unité cqw suit la largeur de `.task-page` (App.vue). */
  --task-gutter: max(1rem, calc((100cqw - var(--page-width)) / 2));
  display: flex;
  flex-direction: column;
  height: 100%;
  outline: none;
  background: var(--color-surface);
  text-align: left;
  animation: task-in 0.22s cubic-bezier(0.2, 0.7, 0.2, 1);
}
@keyframes task-in {
  from { transform: translateX(2rem); opacity: 0; }
}
/* Même fondu que d'une page du menu à l'autre (TabPages). */
@keyframes task-fade {
  from { transform: translateY(8px); opacity: 0; }
}
.task-header {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
  padding: 0.4rem var(--task-gutter);
}
.task-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-left: -0.75rem;
  flex-shrink: 0;
  border: none;
  border-radius: 0.6rem;
  background: none;
  color: var(--color-text);
  cursor: pointer;
}
.task-back:hover {
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
h1 {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: normal;
}
.task-nav {
  flex-shrink: 0;
}
.task-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.75rem var(--task-gutter) 1.5rem;
}
.task-body--fill {
  position: relative;
  overflow: hidden;
  padding: 0;
}
.task-footer {
  display: flex;
  gap: 0.5rem;
  flex-shrink: 0;
  padding: 0.75rem var(--task-gutter) max(0.75rem, env(safe-area-inset-bottom));
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 20%, transparent);
}
.task-footer :deep(.app-btn) {
  flex: 1;
  min-width: 0;
  min-height: 2.75rem;
}
@media (min-width: 768px) {
  .task {
    --task-gutter: max(1.5rem, calc((100cqw - var(--page-width)) / 2));
    animation: task-fade 0.18s cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .task-header { padding-block: 1rem 0.75rem; }
  h1 { font-size: 1.35rem; }
}
@media (min-width: 1024px) {
  .task--nav {
    /* Le contenu va jusqu'au bord droit de la fenêtre, où se place sa barre de défilement. */
    --task-content: 38rem;
    display: grid;
    grid-template: 'header header' auto 'nav body' minmax(0, 1fr) 'nav footer' auto / calc(var(--task-gutter) + 13.5rem) minmax(0, 1fr);
  }
  .task--nav .task-header { grid-area: header; }
  .task--nav .task-nav { grid-area: nav; padding-left: var(--task-gutter); overflow-y: auto; }
  .task--nav .task-body { grid-area: body; }
  .task--nav .task-footer {
    grid-area: footer;
    padding-left: 2rem;
    padding-right: max(var(--task-gutter), calc(100% - 2rem - var(--task-content)));
  }
}
@media (prefers-reduced-motion: reduce) {
  .task { animation: none; }
}
</style>
