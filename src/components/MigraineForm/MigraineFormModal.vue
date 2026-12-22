<template>
  <div class="modal-backdrop" @pointerdown.stop @touchstart.stop>
    <div ref="sheetRef" class="modal-sheet" role="dialog" aria-modal="true" :aria-label="modalTitle">
      <header class="modal-header">
        <div class="modal-title-row">
          <span class="modal-form-title">{{ modalTitle }}</span>
        </div>
        <div class="stepper-nav" ref="stepperNavRef" role="tablist">
          <button
            v-for="(icon, i) in stepIcons"
            :key="i"
            type="button"
            class="stepper-btn"
            :class="{ active: i === stepIndex, past: props.editId ? i !== stepIndex : i < stepIndex }"
            role="tab"
            :aria-selected="i === stepIndex"
            :aria-label="stepTitles[i]"
            @click="goToStep(i)"
          >
            <component :is="icon" :size="18" />
            <span class="stepper-label">{{ stepShortTitles[i] }}</span>
            <span
              v-if="(props.editId || i < stepIndex) && stepMissingCount(i, draft) > 0"
              class="step-todo-dot"
              title="À compléter"
            ></span>
          </button>
        </div>
        <div class="modal-header-actions">
          <SoftModeButton />
          <AppModalCloseBtn title="Fermer (ta saisie est conservée)" @click="finish(false)" />
        </div>
      </header>
      <div class="progress-bar">
        <div class="progress-bar-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>

      <div class="modal-body" :class="{ transitioning: isTransitioning }" ref="modalBodyRef" :style="transitionBodyStyle">
        <div class="modal-body-inner">
          <Transition
            :name="transitionName"
            @before-enter="onBeforeEnter"
            @after-leave="onAfterLeave"
          >
            <component :is="steps[stepIndex]" v-model="draft" :key="stepIndex" :edit-id="props.editId" @go="goToStep" @delete="executeDelete" @manage="showCatalog = true" />
          </Transition>
        </div>
      </div>

      <div class="modal-actions">
        <AppButton
          variant="muted"
          ghost
          size="lg"
          class="action-nav"
          :style="prevVisible ? {} : { visibility: 'hidden' }"
          @click="goPrev"
        >
          <ArrowLeft :size="16" />
          Préc.
        </AppButton>
        <AppButton
          variant="primary"
          :ghost="!isLastStep"
          size="lg"
          class="action-save"
          :class="{ 'action-save--last': isLastStep }"
          @click="finish(true)"
        >
          Enregistrer
        </AppButton>
        <AppButton v-if="!isLastStep" variant="primary" size="lg" class="action-nav" @click="goNext">
          Suiv.
          <ArrowRight :size="16" />
        </AppButton>
      </div>
    </div>
    <CatalogModal v-if="showCatalog" class="form-catalog" @close="showCatalog = false" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import AppModalCloseBtn from '../AppModalCloseBtn.vue'
import AppButton from '../AppButton.vue'
import { useSwipe } from '@vueuse/core'
import { ArrowRight, ArrowLeft, Clock, Gauge, Pill, Heart, Brain, Zap, FileText, CheckSquare } from 'lucide-vue-next'
import { nextStepIndex, prevStepIndex } from './stepNav'
import StepWhen from './StepWhen.vue'
import StepIntensity from './StepIntensity.vue'
import StepMedocs from './StepMedocs.vue'
import StepSymptoms from './StepSymptoms.vue'
import StepLocation from './StepLocation.vue'
import StepTriggers from './StepTriggers.vue'
import StepNotes from './StepNotes.vue'
import StepRecap from './StepRecap.vue'
import { loadDraft, saveDraft, clearDraft, canSaveDraft, loadDraftStep, saveDraftStep, type MigraineDraft } from './draft'
import type { Migraine } from '../../types/migraine'
import { useMigrainesStore } from '../../stores/migraines'
import { useToastStore } from '../../stores/toast'
import { formatDateWithYear, formatMigraineTitleDate } from '../../utils/date'
import { stepMissingCount } from '../../utils/stepValidation'
import CatalogModal from '../CatalogModal.vue'
import SoftModeButton from '../SoftModeButton.vue'
import { useOverlay } from '../../composables/useOverlay'

const props = defineProps<{ editId?: string }>()
const emit = defineEmits<{ close: [] }>()
const migraines = useMigrainesStore()
const toastStore = useToastStore()

const steps = [StepWhen, StepIntensity, StepMedocs, StepSymptoms, StepLocation, StepTriggers, StepNotes, StepRecap]
const stepTitles = ['Quand ?', 'Intensité', 'Médicaments', 'Symptômes', 'Zone', 'Déclencheurs', 'Notes', 'Récapitulatif']
const stepShortTitles = ['Quand', 'Intensité', 'Médocs', 'Symptômes', 'Zone', 'Déclencheurs', 'Notes', 'Récap']
const stepIcons = [Clock, Gauge, Pill, Heart, Brain, Zap, FileText, CheckSquare]

const stepIndex = ref(props.editId ? steps.length - 1 : loadDraftStep())
const draft = ref<MigraineDraft>(props.editId ? migraines.getById(props.editId)! : loadDraft())
const sheetRef = ref<HTMLElement | null>(null)

const showCatalog = ref(false)

const progressPercent = computed(() => ((stepIndex.value + 1) / steps.length) * 100)
const canSave = computed(() => canSaveDraft(draft.value))
const modalTitle = computed(() => {
  const label = props.editId ? 'Modifier la crise' : 'Nouvelle crise'
  return draft.value.date ? `${label} · ${formatDateWithYear(draft.value.date)}` : label
})

const modalBodyRef = ref<HTMLElement | null>(null)
const stepperNavRef = ref<HTMLElement | null>(null)
const transitionName = ref<'slide-next' | 'slide-prev'>('slide-next')
const isTransitioning = ref(false)
const transitionBodyHeight = ref<number | null>(null)

const transitionBodyStyle = computed(() =>
  transitionBodyHeight.value !== null
    ? { minHeight: transitionBodyHeight.value + 'px' }
    : {}
)

const prevVisible = computed(() => stepIndex.value > 0)
const isLastStep = computed(() => stepIndex.value === steps.length - 1)

function onBeforeEnter() {
  transitionBodyHeight.value = modalBodyRef.value?.offsetHeight ?? null
  isTransitioning.value = true
}

function onAfterLeave() {
  isTransitioning.value = false
  transitionBodyHeight.value = null
}

// ─── Enregistrement ─────────────────────────────────────────────────────────
// Un seul chemin : `persist`. L'identifiant est gardé dès la première fois, une saisie ne crée donc
// jamais plus d'une crise.

/** État de la crise à l'ouverture, pour « Annuler ». Null s'il s'agit d'une création. */
const original: Migraine | null = draft.value.id ? (migraines.getById(draft.value.id) ?? null) : null

function content(d: MigraineDraft): string {
  const { id: _id, ...rest } = d
  return JSON.stringify(rest)
}

const initialContent = content(draft.value)
let savedContent: string | null = original ? initialContent : null
let engaged = false
let finished = false
let saveTimer: ReturnType<typeof setTimeout> | null = null

function persist() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (!canSave.value || content(draft.value) === savedContent) return
  const saved = migraines.save(JSON.parse(JSON.stringify(draft.value)))
  savedContent = content(draft.value)
  draft.value.id = saved.id
  if (!props.editId) saveDraft(draft.value)
}

/** Termine la saisie. Sans demande explicite, un formulaire resté intact ne crée rien. */
function finish(explicit: boolean) {
  if (finished) return
  if (explicit || engaged) persist()
  finished = true
  // Leur « Annuler » agit sur le formulaire : il ne ferait plus rien une fois celui-ci fermé.
  toastStore.removeGroup('saisie')
  if (!props.editId) clearDraft()
  if (draft.value.id) notifySaved(draft.value.id)
  emit('close')
}

function notifySaved(id: string) {
  if (!original) {
    toastStore.add({
      type: 'success',
      message: 'Crise enregistrée',
      action: { label: 'Annuler', handler: () => migraines.remove(id) },
    })
  } else if (savedContent !== initialContent) {
    toastStore.add({
      type: 'success',
      message: 'Crise mise à jour',
      action: { label: 'Annuler', handler: () => migraines.revertTo(original) },
    })
  }
}

watch(
  draft,
  () => {
    if (finished) return
    if (content(draft.value) === (savedContent ?? initialContent)) return
    engaged = true
    if (!props.editId) saveDraft(draft.value)
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(persist, 500)
  },
  { deep: true },
)

// Fermeture par un autre chemin (navigation) : rien de ce qui a été saisi ne se perd.
onUnmounted(() => {
  if (!finished) finish(false)
})

useOverlay(() => finish(false), sheetRef)

/** Avancer dans les étapes vaut intention d'enregistrer : on peut poser le téléphone à tout moment. */
function saveProgress() {
  engaged = true
  persist()
}

function goNext() {
  saveProgress()
  const next = nextStepIndex(stepIndex.value, steps.length)
  if (next === stepIndex.value) return
  transitionName.value = 'slide-next'
  stepIndex.value = next
  if (!props.editId) saveDraftStep(stepIndex.value)
}

function goPrev() {
  saveProgress()
  const prev = prevStepIndex(stepIndex.value, steps.length)
  if (prev === stepIndex.value) return
  transitionName.value = 'slide-prev'
  stepIndex.value = prev
  if (!props.editId) saveDraftStep(stepIndex.value)
}

function goToStep(i: number) {
  if (i === stepIndex.value) return
  saveProgress()
  transitionName.value = i > stepIndex.value ? 'slide-next' : 'slide-prev'
  stepIndex.value = i
  if (!props.editId) saveDraftStep(stepIndex.value)
}

useSwipe(modalBodyRef, {
  onSwipeEnd(_event, direction) {
    if (showCatalog.value) return
    if (direction === 'left') goNext()
    else if (direction === 'right') goPrev()
  },
})

watch(stepIndex, async (i) => {
  await nextTick()
  const btn = stepperNavRef.value?.querySelectorAll('.stepper-btn')[i] as HTMLElement | undefined
  btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
})

function executeDelete() {
  if (!props.editId) return
  const snapshot = migraines.getById(props.editId)
  if (!snapshot) return
  if (saveTimer) clearTimeout(saveTimer)
  finished = true
  toastStore.removeGroup('saisie')
  migraines.remove(props.editId)
  toastStore.add({
    type: 'danger',
    message: `Crise du ${formatMigraineTitleDate(snapshot.date)} supprimée`,
    action: {
      label: 'Annuler',
      handler: () => migraines.restore(snapshot),
    },
  })
  emit('close')
}
</script>

<style scoped>
/* Plein écran sur mobile : recouvre l'en-tête de l'app, il n'y a qu'une chose à faire. */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 45;
}
.modal-sheet {
  background: var(--color-surface);
  width: 100%;
  box-sizing: border-box;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  border-radius: 0;
  overflow: hidden;
}
.modal-header {
  display: flex;
  flex-direction: column;
  padding: 0.6rem 1rem 0.4rem;
  gap: 0.3rem;
}
.modal-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.modal-form-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-text);
  line-height: 2.75rem;
}
.modal-header {
  position: relative;
}
.modal-header-actions {
  position: absolute;
  top: 0.4rem;
  right: 0.5rem;
  display: flex;
  align-items: center;
}
.stepper-nav {
  display: flex;
  gap: 0.2rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

}
.stepper-nav::-webkit-scrollbar { display: none; }
.stepper-btn {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.3rem 0.5rem;
  border-radius: 0.4rem;
  border: 1px solid transparent;
  background: none;
  cursor: pointer;
  color: var(--color-muted);
  scroll-snap-align: start;
  min-width: 3.5rem;
  min-height: 3rem;
  position: relative;
}
.step-todo-dot {
  position: absolute;
  top: 0.25rem;
  right: 0.5rem;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  border: 1.5px solid var(--color-muted);
}
.stepper-btn.past {
  color: var(--color-text);
}
.stepper-btn.active {
  color: var(--color-accent);
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 10%, transparent);
}
.stepper-label {
  font-size: 0.75rem;
  white-space: nowrap;
}
.progress-bar {
  height: 0.25rem;
  background: var(--color-bg);
  margin: 0 1.5rem;
  border-radius: 0.25rem;
  overflow: hidden;
}
.progress-bar-fill {
  height: 100%;
  background: var(--color-accent);
  transition: width 0.2s ease;
}
.modal-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
}
.modal-body.transitioning {
  overflow: hidden;
}
.modal-body-inner {
  margin: auto;
  width: 100%;
  padding: 1.25rem 1.5rem;
  box-sizing: border-box;
  flex-shrink: 0;
  position: relative;
  text-align: left;
}
.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition: transform 0.22s ease, opacity 0.22s ease;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  padding: 1.25rem 1.5rem;
}
.slide-next-enter-from {
  transform: translateX(100%);
  opacity: 0;
}
.slide-next-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}
.slide-prev-enter-from {
  transform: translateX(-100%);
  opacity: 0;
}
.slide-prev-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
.modal-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 1rem max(0.75rem, env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-bg);
  flex-shrink: 0;
}
/* Le répertoire s'ouvre par-dessus la saisie : il doit recouvrir la feuille, y compris sur desktop. */
.form-catalog {
  top: 0;
  z-index: 35;
}
.action-nav,
.action-save {
  flex: 1;
  min-width: 0;
  min-height: 2.75rem;
  padding-inline: 0.5rem;
}
.action-save--last {
  flex: 2;
}
@media (max-width: 1023px) {
  .form-catalog :deep(.modal-sheet) {
    height: 100dvh;
  }
}
@media (min-width: 1024px) {
  .modal-backdrop {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem;
  }
  .modal-sheet {
    width: 480px;
    height: calc(100dvh - 4rem);
    border-radius: 1rem;
  }
}
</style>
