<template>
  <Teleport to="body">
    <Transition name="sheet" appear>
      <div ref="backdropRef" class="sheet-backdrop" :class="{ side }" @click.self="$emit('close')" @pointerdown.stop @touchstart.stop>
        <div
          ref="rootRef"
          class="sheet"
          :class="{ wide, dragging }"
          :style="drag ? { '--drag': `${drag}px` } : undefined"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <div class="sheet-grabber" aria-hidden="true"></div>
          <header class="sheet-header">
            <button v-if="back" type="button" class="sheet-back" aria-label="Retour" @click="$emit('back')">
              <ArrowLeft :size="20" />
            </button>
            <div class="sheet-titles">
              <h2>{{ title }}</h2>
              <p v-if="subtitle">{{ subtitle }}</p>
            </div>
            <AppModalCloseBtn @click="$emit('close')" />
          </header>
          <div ref="bodyRef" class="sheet-body"><slot /></div>
          <footer v-if="$slots.footer" class="sheet-footer"><slot name="footer" /></footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUnmounted, ref } from 'vue'
import { ArrowLeft } from 'lucide-vue-next'
import AppModalCloseBtn from './AppModalCloseBtn.vue'
import { useOverlay } from '../composables/useOverlay'
import { playLeave } from '../utils/leaveMotion'

// Fenêtre d'une action ou d'une consultation courte : voir docs/ux/pages-et-fenetres.md.
// Mobile : monte du bas et se tire vers le bas pour fermer. PC : au centre, ou à droite avec `side`.
const props = defineProps<{ title: string; subtitle?: string; wide?: boolean; side?: boolean; back?: boolean }>()
const emit = defineEmits<{ close: []; back: [] }>()

const backdropRef = ref<HTMLElement | null>(null)
const rootRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
useOverlay(() => (props.back ? emit('back') : emit('close')), rootRef)

// ─── Tirer vers le bas pour fermer ──────────────────────────────────────────

const LOCK_PX = 8
const FLICK_PX_PER_MS = 0.5
const drag = ref(0)
const dragging = ref(false)
let start: { x: number; y: number } | null = null
let last = { y: 0, t: 0, velocity: 0 }

function onStart(e: TouchEvent) {
  start = null
  if (e.touches.length !== 1 || !window.matchMedia('(max-width: 767px)').matches) return
  const target = e.target as Element
  // Un contenu déjà défilé doit d'abord remonter ; un champ de texte garde ses propres gestes.
  if (target.closest('textarea, input[type="range"]')) return
  if (bodyRef.value?.contains(target) && bodyRef.value.scrollTop > 0) return
  start = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  last = { y: start.y, t: e.timeStamp, velocity: 0 }
}

function onMove(e: TouchEvent) {
  if (!start) return
  const { clientX, clientY } = e.touches[0]
  const dy = clientY - start.y
  if (!dragging.value) {
    const dx = Math.abs(clientX - start.x)
    if (Math.max(dx, Math.abs(dy)) < LOCK_PX) return
    if (dy <= dx) {
      start = null
      return
    }
    dragging.value = true
  }
  if (e.cancelable) e.preventDefault()
  const dt = e.timeStamp - last.t
  if (dt > 0) last = { y: clientY, t: e.timeStamp, velocity: (clientY - last.y) / dt }
  drag.value = Math.max(0, dy)
}

async function onEnd(e: TouchEvent) {
  start = null
  if (!dragging.value) return
  dragging.value = false
  const flicked = last.velocity > FLICK_PX_PER_MS && e.timeStamp - last.t < 80
  if (flicked || drag.value > Math.min(160, rootRef.value!.offsetHeight * 0.3)) {
    emit('close')
    await nextTick()
  }
  // Pas tirée assez loin, ou fermeture refusée (saisie à confirmer) : la feuille reprend sa place.
  if (rootRef.value) drag.value = 0
}

function onCancel() {
  start = null
  dragging.value = false
  drag.value = 0
}

onMounted(() => {
  const el = rootRef.value!
  el.addEventListener('touchstart', onStart, { passive: true })
  el.addEventListener('touchmove', onMove, { passive: false })
  el.addEventListener('touchend', onEnd)
  el.addEventListener('touchcancel', onCancel)
})

// ─── Départ ─────────────────────────────────────────────────────────────────

let leaving: { backdrop: HTMLElement; panel: HTMLElement; body: HTMLElement; scroll: number } | null = null
onBeforeUnmount(() => {
  const body = bodyRef.value!
  leaving = { backdrop: backdropRef.value!, panel: rootRef.value!, body, scroll: body.scrollTop }
})
onUnmounted(() => {
  if (!leaving) return
  const mobile = window.matchMedia('(max-width: 767px)').matches
  const out = mobile ? 'translateY(100%)' : props.side ? 'translateX(100%)' : 'translateY(1.5rem) scale(0.98)'
  playLeave(leaving.backdrop, leaving.panel, out, mobile || props.side ? 200 : 120)
  leaving.body.scrollTop = leaving.scroll
})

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
  border-radius: 1.25rem 1.25rem 0 0;
  background: var(--color-surface);
  color: var(--color-text);
  text-align: left;
  transform: translateY(var(--drag, 0));
}
.sheet:not(.dragging) {
  transition: transform 0.26s cubic-bezier(0.2, 0.7, 0.2, 1);
}
.sheet-enter-active {
  transition: background-color 0.26s ease;
}
.sheet-enter-from {
  background-color: transparent;
}
.sheet-enter-from .sheet {
  transform: translateY(100%);
}
.sheet-grabber {
  flex-shrink: 0;
  width: 2.5rem;
  height: 0.25rem;
  margin: 0.6rem auto 0;
  border-radius: 0.25rem;
  background: color-mix(in srgb, var(--color-muted) 45%, transparent);
}
.sheet-header {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
  padding: 0.2rem 0.5rem 0.4rem 1.25rem;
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
.sheet-titles {
  flex: 1;
  min-width: 0;
}
.sheet-header h2 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--color-text);
  overflow-wrap: anywhere;
}
.sheet-header p {
  font-size: 0.85rem;
  line-height: 1.35;
  color: var(--color-muted);
}
.sheet-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1rem 1.25rem;
}
/* Sans pied de feuille, le contenu descend jusqu'à la barre de gestes du téléphone. */
.sheet-body:last-child {
  padding-bottom: max(1.25rem, env(safe-area-inset-bottom));
}
.sheet-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  flex-shrink: 0;
  padding: 0.75rem 1.25rem max(0.75rem, env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-bg);
}
.sheet-footer :deep(.app-btn) {
  flex: 1;
  min-height: 2.75rem;
}
@media (min-width: 768px) {
  .sheet-backdrop { align-items: center; }
  .sheet-grabber { display: none; }
  .sheet-header { padding-top: 0.4rem; }
  .sheet {
    width: min(92vw, 560px);
    max-height: calc(100dvh - 4rem);
    border-radius: 1rem;
  }
  .sheet.wide { width: min(92vw, 860px); }
  .sheet-enter-from .sheet { transform: translateY(1.5rem); }
  .sheet-enter-active { transition: opacity 0.18s ease; }
  .sheet-enter-from { opacity: 0; }

  .sheet-backdrop.side { justify-content: flex-end; background: rgba(0, 0, 0, 0.25); }
  .side .sheet {
    width: 400px;
    height: 100dvh;
    max-height: none;
    border-radius: 1rem 0 0 1rem;
  }
  .side.sheet-enter-from .sheet { transform: translateX(100%); }
}
@media (prefers-reduced-motion: reduce) {
  .sheet:not(.dragging),
  .sheet-enter-active { transition: none; }
}
</style>
