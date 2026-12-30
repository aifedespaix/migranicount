<template>
  <TaskPage :title="title" back-label="Retour (ta saisie est conservée)" fill @back="finish(false)">
    <template #header><SoftModeButton class="soft-mode" /></template>
    <template #nav>
      <div ref="stepperNavRef" class="stepper-nav" role="tablist" aria-label="Étapes">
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
      <div class="progress-bar" aria-hidden="true">
        <div class="progress-bar-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>
    </template>

    <div
      ref="bodyRef"
      class="steps"
      :class="{ dragging: isDragging }"
      :style="{ '--drag': dragX + 'px' }"
    >
      <!-- Chaque étape défile pour elle-même : elle s'ouvre toujours en haut, sans dépendre de la hauteur des autres. -->
      <Transition :name="transitionName" @after-enter="dragX = 0">
        <section :key="stepIndex" class="step-pane" :aria-labelledby="`step-title-${stepIndex}`">
          <header class="step-head">
            <h2 :id="`step-title-${stepIndex}`" class="step-title" :class="{ 'visually-hidden': props.editId && isLastStep }">{{ stepQuestions[stepIndex].title }}</h2>
            <p v-if="stepQuestions[stepIndex].hint" class="step-hint">{{ stepQuestions[stepIndex].hint }}</p>
          </header>
          <component
            :is="steps[stepIndex]"
            v-model="draft"
            :edit-id="props.editId"
            @go="goFromRecap"
            @delete="executeDelete"
            @cancel="cancelCreation"
          />
        </section>
      </Transition>
    </div>

    <template #footer>
      <AppButton
        v-if="stepIndex > 0"
        variant="muted"
        ghost
        size="lg"
        class="action-nav"
        @click="goPrev"
      >
        <ArrowLeft :size="16" />
        Préc.
      </AppButton>
      <AppButton
        v-else-if="!props.editId"
        variant="muted"
        ghost
        size="lg"
        class="action-nav"
        aria-label="Annuler cette crise"
        @click="cancelCreation"
      >
        Annuler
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
      <AppButton v-if="fromRecap" variant="primary" size="lg" class="action-nav" @click="goToStep(lastStep)">
        <CheckSquare :size="16" />
        Récap
      </AppButton>
      <AppButton v-else-if="!isLastStep" variant="primary" size="lg" class="action-nav" @click="goNext">
        Suiv.
        <ArrowRight :size="16" />
      </AppButton>
    </template>
  </TaskPage>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import AppButton from '../AppButton.vue'
import TaskPage from '../TaskPage.vue'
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
import { loadDraft, saveDraft, clearDraft, canSaveDraft, hasSavedDraft, loadDraftStep, saveDraftStep, type MigraineDraft } from './draft'
import type { Migraine } from '../../types/migraine'
import { useMigrainesStore } from '../../stores/migraines'
import { useToastStore } from '../../stores/toast'
import { formatDateWithYear, formatMigraineTitleDate } from '../../utils/date'
import { stepMissingCount } from '../../utils/stepValidation'
import SoftModeButton from '../SoftModeButton.vue'

const props = defineProps<{ editId?: string }>()
const emit = defineEmits<{ close: [] }>()
const migraines = useMigrainesStore()
const toastStore = useToastStore()

const steps = [StepWhen, StepIntensity, StepMedocs, StepSymptoms, StepLocation, StepTriggers, StepNotes, StepRecap]
const stepTitles = ['Quand ?', 'Intensité', 'Médicaments', 'Symptômes', 'Zone', 'Déclencheurs', 'Notes', 'Récapitulatif']
const stepShortTitles = ['Quand', 'Intensité', 'Médocs', 'Symptômes', 'Zone', 'Déclencheurs', 'Notes', 'Récap']
const stepQuestions: { title: string; hint?: string }[] = [
  { title: 'Quand a commencé la crise ?' },
  { title: 'Quelle intensité ?', hint: 'Au pire moment de la crise.' },
  { title: 'Qu’as-tu pris ?', hint: 'Rien pris ? Passe à la suite.' },
  { title: 'Quels symptômes ?', hint: 'Choisis tout ce que tu as ressenti.' },
  { title: 'Où as-tu mal ?', hint: 'Tête vue de dos : ta gauche est à gauche.' },
  { title: 'Qu’est-ce qui a pu la déclencher ?', hint: 'Choisis tout ce qui te semble possible.' },
  { title: 'Autre chose à noter ?', hint: 'Contexte, ressenti, sommeil, journée stressante…' },
  { title: props.editId ? 'En résumé' : 'Tout est bon ?', hint: 'Appuie sur un bloc pour le modifier.' },
]
const stepIcons = [Clock, Gauge, Pill, Heart, Brain, Zap, FileText, CheckSquare]

const stepIndex = ref(props.editId ? steps.length - 1 : loadDraftStep())
const draft = ref<MigraineDraft>(props.editId ? migraines.getById(props.editId)! : loadDraft())

const progressPercent = computed(() => ((stepIndex.value + 1) / steps.length) * 100)
const canSave = computed(() => canSaveDraft(draft.value))
const title = computed(() => {
  const label = props.editId ? 'Modifier la crise' : 'Nouvelle crise'
  return draft.value.date ? `${label} · ${formatDateWithYear(draft.value.date)}` : label
})

const bodyRef = ref<HTMLElement | null>(null)
const stepperNavRef = ref<HTMLElement | null>(null)
const transitionName = ref<'step-next' | 'step-prev'>('step-next')
const lastStep = steps.length - 1
const isLastStep = computed(() => stepIndex.value === lastStep)
/** Étape ouverte depuis le récapitulatif : on y revient en un appui, sans repasser par les autres. */
const fromRecap = ref(false)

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
/** Saisie reprise après une interruption : elle a un contenu même si rien n'y est encore touché. */
const resumed = !props.editId && hasSavedDraft()
let engaged = false
let finished = false
let saveTimer: ReturnType<typeof setTimeout> | null = null

/** Copie sans réactivité. Le JSON oublie les champs vides : sans le remettre, « intensité non notée »
 *  resterait sur une crise dont l'intensité vient d'être choisie. */
function plainDraft(): MigraineDraft {
  return { ...JSON.parse(JSON.stringify(draft.value)), intensiteParDefaut: draft.value.intensiteParDefaut }
}

function persist() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (!canSave.value || content(draft.value) === savedContent) return
  const saved = migraines.save(plainDraft())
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

// Départ par un autre chemin (Retour du téléphone, menu) : rien de ce qui a été saisi ne se perd.
onUnmounted(() => {
  if (!finished) finish(false)
})

/** Avancer dans les étapes vaut intention d'enregistrer : on peut poser le téléphone à tout moment. */
function saveProgress() {
  engaged = true
  persist()
}

function goToStep(i: number) {
  if (i === stepIndex.value) return
  saveProgress()
  fromRecap.value = false
  transitionName.value = i > stepIndex.value ? 'step-next' : 'step-prev'
  stepIndex.value = i
  if (!props.editId) saveDraftStep(i)
}

function goNext() {
  goToStep(nextStepIndex(stepIndex.value, steps.length))
}

function goPrev() {
  goToStep(prevStepIndex(stepIndex.value, steps.length))
}

function goFromRecap(i: number) {
  goToStep(i)
  fromRecap.value = true
}

// ─── Balayage ───────────────────────────────────────────────────────────────
// L'étape suit le doigt, puis glisse jusqu'au bout ou revient à sa place.

const SWIPE_MIN = 60
const dragX = ref(0)
const isDragging = ref(false)
let dragAxis: 'x' | 'y' | null = null

const { lengthX, lengthY } = useSwipe(bodyRef, {
  threshold: 12,
  onSwipeStart() {
    dragAxis = null
  },
  onSwipe() {
    dragAxis ??= Math.abs(lengthX.value) > Math.abs(lengthY.value) ? 'x' : 'y'
    if (dragAxis !== 'x') return
    isDragging.value = true
    const dx = -lengthX.value
    const blocked = dx > 0 ? stepIndex.value === 0 : isLastStep.value
    dragX.value = blocked ? dx / 5 : dx
  },
  onSwipeEnd() {
    if (dragAxis !== 'x') return
    isDragging.value = false
    const dx = -lengthX.value
    const before = stepIndex.value
    if (dx <= -SWIPE_MIN) goNext()
    else if (dx >= SWIPE_MIN) goPrev()
    // En cas de changement, le décalage sert de départ à l'animation et s'efface à la fin.
    if (stepIndex.value === before) dragX.value = 0
  },
})

function revealStep(behavior: ScrollBehavior) {
  const btn = stepperNavRef.value?.querySelectorAll('.stepper-btn')[stepIndex.value]
  btn?.scrollIntoView({ behavior, block: 'nearest', inline: 'center' })
}

// Une crise s'ouvre sur le récapitulatif, dernière étape : sans ça, son onglet serait hors de l'écran.
onMounted(() => revealStep('instant'))
watch(stepIndex, async () => {
  await nextTick()
  revealStep('smooth')
})

/** Abandonne une crise lancée par erreur : rien ne reste dans la liste, même si elle y était déjà enregistrée. */
function cancelCreation() {
  if (finished || props.editId) return
  if (saveTimer) clearTimeout(saveTimer)
  finished = true
  toastStore.removeGroup('saisie')
  const abandoned = plainDraft()
  const saved = abandoned.id ? migraines.getById(abandoned.id) : undefined
  if (saved) migraines.remove(saved.id)
  clearDraft()
  if (saved || engaged || resumed) {
    toastStore.add({
      type: 'removed',
      message: 'Crise annulée',
      action: {
        label: 'Rétablir',
        handler: () => {
          if (saved) migraines.restore({ ...saved, ...abandoned, id: saved.id })
          else migraines.save(abandoned)
        },
      },
    })
  }
  emit('close')
}

function executeDelete() {
  if (!props.editId) return
  const snapshot = migraines.getById(props.editId)
  if (!snapshot) return
  if (saveTimer) clearTimeout(saveTimer)
  finished = true
  toastStore.removeGroup('saisie')
  migraines.remove(props.editId)
  toastStore.add({
    type: 'removed',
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
.stepper-nav {
  display: flex;
  gap: 0.2rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding-inline: 1rem;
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
  margin: 0.4rem 1.5rem 0;
  border-radius: 0.25rem;
  overflow: hidden;
}
.progress-bar-fill {
  height: 100%;
  background: var(--color-accent);
  transition: width 0.2s ease;
}
.steps {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.step-pane {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  padding: 1.25rem 1.5rem;
  background: var(--color-surface);
  text-align: left;
  transform: translateX(var(--drag, 0));
}
.steps:not(.dragging) .step-pane {
  transition: transform 0.28s cubic-bezier(0.22, 0.8, 0.3, 1);
}
.step-head {
  margin-bottom: 1.25rem;
}
.step-title {
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.3;
  text-wrap: balance;
}
/* Une crise ouverte depuis la liste a déjà son titre en haut de la page. */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.step-title.visually-hidden + .step-hint {
  margin: -0.5rem 0 -0.5rem;
}
.step-hint {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  line-height: 1.4;
  color: var(--color-muted);
}
/* Les deux étapes avancent bord à bord, depuis l'endroit où le doigt les a laissées. */
.step-pane.step-next-enter-from {
  transform: translateX(calc(100% + var(--drag, 0px)));
}
.step-pane.step-prev-enter-from {
  transform: translateX(calc(-100% + var(--drag, 0px)));
}
.step-pane.step-next-enter-to,
.step-pane.step-prev-enter-to {
  transform: translateX(0);
}
.step-pane.step-next-leave-to {
  transform: translateX(-100%);
}
.step-pane.step-prev-leave-to {
  transform: translateX(100%);
}
.step-next-leave-active,
.step-prev-leave-active {
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .steps:not(.dragging) .step-pane {
    transition: none;
  }
}
.action-save--last {
  flex: 2 !important;
}
@media (max-width: 1023px) {
  .app-btn { padding-inline: 0.5rem; }
}
/* L'en-tête de l'appli, visible dès cette largeur, a déjà ce bouton. */
@media (min-width: 768px) {
  .soft-mode { display: none; }
}
/* PC : les étapes se lisent en colonne à gauche, le contenu garde une largeur de lecture. */
@media (min-width: 1024px) {
  .stepper-nav {
    flex-direction: column;
    overflow: visible;
    padding: 0.5rem 0 0;
  }
  .stepper-btn {
    flex-direction: row;
    gap: 0.75rem;
    padding: 0 0.85rem;
    min-height: 2.75rem;
  }
  .stepper-label { font-size: 0.95rem; }
  .step-todo-dot { position: static; margin-left: auto; }
  .progress-bar { display: none; }
  .step-pane {
    padding: 0.75rem max(var(--task-gutter), calc(100% - 2rem - var(--task-content))) 1.5rem 2rem;
  }
}
</style>
