<template>
  <Teleport to="body">
    <div class="toast-container" aria-live="polite">
      <Transition name="toast">
        <div
          v-if="shown"
          :key="shown.id"
          class="toast"
          :class="{ 'toast--danger': shown.type === 'danger', 'toast--dragging': dragX !== null }"
          :role="shown.type === 'danger' ? 'alert' : undefined"
          :style="offset ? { transform: `translateX(${offset}px)`, opacity: 1 - Math.min(0.8, Math.abs(offset) / 160) } : undefined"
          @mouseenter="hold"
          @mouseleave="release"
          @focusin="hold"
          @focusout="release"
          @pointerdown="onDown"
          @pointermove="onMove"
          @pointerup="onUp"
          @pointercancel="onCancel"
        >
          <component :is="ICONS[shown.type]" :size="20" class="toast-icon" aria-hidden="true" />
          <span class="toast-message">{{ shown.message }}</span>
          <button v-if="shown.action" type="button" class="toast-btn" @click="toast.runAction(shown.id)">{{ shown.action.label }}</button>
          <button
            type="button"
            class="toast-close"
            :class="{ 'toast-close--always': shown.type === 'danger' }"
            aria-label="Fermer le message"
            @click="toast.remove(shown.id)"
          >
            <X :size="18" aria-hidden="true" />
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { Check, CircleAlert, Info, Trash2, X } from 'lucide-vue-next'
import { useToastStore } from '../stores/toast'

const ICONS = { success: Check, removed: Trash2, info: Info, danger: CircleAlert }

const toast = useToastStore()
const shown = computed(() => toast.current)

// ─── Durée : le compte s'arrête tant qu'on lit, qu'on survole ou qu'on touche ───
let timer: ReturnType<typeof setTimeout> | undefined
let startedAt = 0
let remaining = 0

function run() {
  clearTimeout(timer)
  const t = shown.value
  if (!t || t.duration <= 0) return
  startedAt = Date.now()
  timer = setTimeout(() => toast.remove(t.id), remaining)
}
function hold() {
  if (timer === undefined) return
  clearTimeout(timer)
  timer = undefined
  remaining = Math.max(1500, remaining - (Date.now() - startedAt))
}
function release() {
  if (timer === undefined) run()
}

watch(
  () => shown.value?.id,
  () => {
    clearTimeout(timer)
    timer = undefined
    dragX.value = null
    offset.value = 0
    remaining = shown.value?.duration ?? 0
    run()
  },
)
onUnmounted(() => clearTimeout(timer))

// ─── Glisser sur le côté pour fermer ───
const SWIPE_AWAY = 72
const dragX = ref<number | null>(null)
const offset = ref(0)

function onDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' || (e.target as Element).closest('button')) return
  hold()
  dragX.value = e.clientX
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (dragX.value !== null) offset.value = e.clientX - dragX.value
}
function onUp() {
  if (dragX.value === null) return
  if (Math.abs(offset.value) > SWIPE_AWAY && shown.value) toast.remove(shown.value.id)
  else onCancel()
}
function onCancel() {
  dragX.value = null
  offset.value = 0
  release()
}
</script>

<style scoped>
/* Sur téléphone : sur la ligne du bouton « + », à sa gauche, sans rien déplacer. */
.toast-container {
  --toast-bg: var(--color-text);
  --toast-text: var(--color-bg);
  --toast-accent: #c4b5fd;
  --toast-danger: #ff9c9c;
  position: fixed;
  left: 1rem;
  right: 5.25rem;
  bottom: calc(var(--bottom-nav-h) + 1rem);
  z-index: 100;
  display: grid;
  align-items: end;
  pointer-events: none;
}
.toast {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 3.5rem;
  padding: 0.4rem 0.4rem 0.4rem 1rem;
  box-sizing: border-box;
  border-radius: 1.1rem;
  background: var(--toast-bg);
  color: var(--toast-text);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);
  font-size: 0.9rem;
  line-height: 1.35;
  text-align: left;
  pointer-events: auto;
  touch-action: pan-y;
  transition: transform 0.18s ease, opacity 0.18s ease;
}
.toast--dragging {
  transition: none;
}
.toast-icon {
  flex-shrink: 0;
  color: var(--toast-accent);
}
.toast--danger .toast-icon {
  color: var(--toast-danger);
}
.toast-message {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.toast-btn,
.toast-close {
  flex-shrink: 0;
  min-width: 2.75rem;
  min-height: 2.75rem;
  border: none;
  border-radius: 0.75rem;
  background: none;
  color: var(--toast-accent);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.toast-btn {
  padding: 0 0.7rem;
}
.toast-close {
  display: none;
  place-items: center;
  padding: 0;
  color: inherit;
}
.toast-close--always {
  display: grid;
}
/* À la souris, on ne glisse pas : la croix reste visible. Au clavier, elle apparaît avec le focus. */
@media (hover: hover) and (pointer: fine) {
  .toast-close { display: grid; }
}
.toast-btn:hover,
.toast-close:hover {
  background: color-mix(in srgb, currentColor 14%, transparent);
}
.toast-btn:focus-visible,
.toast-close:focus-visible {
  outline: 2px solid var(--toast-accent);
  outline-offset: -2px;
}
[data-theme='dark'] .toast-container {
  --toast-accent: #6d28d9;
  --toast-danger: #b42318;
}
/* Mode doux : pas de grand aplat clair. */
[data-theme='migraine'] .toast-container {
  --toast-bg: var(--color-surface);
  --toast-text: var(--color-text);
  --toast-accent: var(--color-accent);
  --toast-danger: var(--color-danger);
}
[data-theme='migraine'] .toast {
  border: 1px solid color-mix(in srgb, var(--color-muted) 45%, transparent);
}

.toast-enter-active {
  transition: transform 0.22s cubic-bezier(0.2, 0.7, 0.2, 1), opacity 0.22s ease;
}
.toast-leave-active {
  transition: opacity 0.12s ease;
  pointer-events: none;
}
.toast-enter-from {
  transform: translateY(1rem);
  opacity: 0;
}
.toast-leave-to {
  opacity: 0;
}

/* « Reprendre » prend presque toute la ligne : le message passe au-dessus. */
body:has(.fab--resume) .toast-container {
  right: 1rem;
  bottom: calc(var(--bottom-nav-h) + 5.25rem);
}
/* Pendant une saisie ou une fenêtre, il n'y a ni barre ni bouton « + » : juste au-dessus des actions. */
:root.on-task .toast-container,
body:has([aria-modal='true']) .toast-container {
  right: 1rem;
  bottom: calc(5rem + env(safe-area-inset-bottom));
}
@media (min-width: 768px) {
  .toast-container,
  body:has(.fab--resume) .toast-container {
    left: auto;
    right: 1.5rem;
    bottom: 1.5rem;
    width: 24rem;
  }
  :root.on-task .toast-container,
  body:has([aria-modal='true']) .toast-container {
    right: 1.5rem;
    bottom: 5rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .toast,
  .toast-enter-active { transition: opacity 0.12s ease; }
  .toast-enter-from { transform: none; }
}
</style>
