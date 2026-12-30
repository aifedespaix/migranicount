<template>
  <li ref="cardRef" class="migraine-card" :class="{ 'migraine-card--news': news }">
    <div class="gutter" :style="{ background: intensityColorValue }"></div>
    <div class="card-body">
      <div class="card-header">
        <button type="button" class="date" :aria-label="`Ouvrir la crise du ${dateLabel}, ${migraine.heureDebut}`" @click="$emit('click')">
          {{ dateLabel }}
          <span v-if="recent" class="date-relative">{{ recent }}</span>
        </button>
        <div class="header-right">
          <span class="time">{{ migraine.heureDebut }}</span>
          <span v-if="migraine.intensiteParDefaut" class="intensity-none">intensité non notée</span>
          <span v-else class="intensity-badge" :style="{ background: intensityColorValue }">{{ migraine.intensite }}/10</span>
        </div>
      </div>

      <div class="card-duration">
        <span v-if="news" class="badge-news">{{ news === 'added' ? 'Nouvelle' : 'Modifiée' }}</span>
        <span v-if="!migraine.heureFin" class="badge-ongoing">En cours</span>
        <span v-else class="duration">{{ durationLabel(migraine) }}</span>
        <span v-if="migraine.avortee" class="badge-avortee">{{ migraine.avortee === true ? 'Stoppée net' : 'Stoppée net (probable)' }}</span>
        <button v-if="!migraine.heureFin" type="button" class="end-btn" @click="$emit('end')">
          <Check :size="14" />
          Terminer
        </button>
      </div>

      <div v-if="migraine.symptomes.length || migraine.medocs.length" class="card-details">
        <div v-if="migraine.symptomes.length" class="detail-row">
          <span class="detail-label">Symptômes</span>
          <div class="pill-list">
            <span v-for="s in migraine.symptomes.slice(0, 3)" :key="s.id" class="pill">{{ s.nom }}</span>
            <span v-if="migraine.symptomes.length > 3" class="pill">+{{ migraine.symptomes.length - 3 }}</span>
          </div>
        </div>
        <div v-if="migraine.medocs.length" class="detail-row">
          <span class="detail-label">Traitement</span>
          <span class="detail-value">{{ migraine.medocs.map(m => m.nom).join(', ') }}</span>
        </div>
      </div>

      <div v-if="migraine.declencheurs.length || zoneLabel" class="card-footer">
        <span v-if="zoneLabel" class="footer-tag">{{ zoneLabel }}</span>
        <span v-for="d in migraine.declencheurs.slice(0, 2)" :key="d.id" class="footer-tag">{{ d.nom }}</span>
        <span v-if="migraine.declencheurs.length > 2" class="footer-more">+{{ migraine.declencheurs.length - 2 }}</span>
      </div>

      <button v-if="duplicated" type="button" class="dup-link" @click="$emit('compare')">
        <Copy :size="14" />
        En double, comparer
      </button>

      <div v-if="missingCount > 0" class="card-incomplete">
        <AppTooltip :content="incompleteTooltip" placement="top">
          <AlertCircle :size="12" class="incomplete-icon" />
        </AppTooltip>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDocumentVisibility, useIntersectionObserver } from '@vueuse/core'
import { formatDateWithYear, formatRelative, toISODate } from '../utils/date'
import { useUnseenStore } from '../stores/unseen'
import type { Migraine } from '../types/migraine'
import { intensityColor as intensityColorFn } from '../utils/intensity'
import { zoneLabel as zoneLabelFn } from '../utils/zone'
import { isEndMissing, stepMissingCount } from '../utils/stepValidation'
import { AlertCircle, Check, Copy } from 'lucide-vue-next'
import { durationLabel } from '../utils/ongoing'
import AppTooltip from './AppTooltip.vue'

const props = defineProps<{
  migraine: Migraine
  duplicated?: boolean
  /** La liste est la page affichée. Elle reste montée derrière les autres : sans ça, une nouveauté
   *  passerait pour vue sans l'avoir été. */
  onScreen?: boolean
}>()
defineEmits<{ click: []; end: []; compare: [] }>()

const unseenStore = useUnseenStore()
const news = computed(() => unseenStore.kindOf(props.migraine.id))

/** Temps passé à l'écran avant de compter comme vue : un défilement rapide ne suffit pas. */
const SEEN_AFTER_MS = 1000
const cardRef = ref<HTMLElement | null>(null)
const inView = ref(false)
const pageVisibility = useDocumentVisibility()
useIntersectionObserver(cardRef, ([entry]) => { inView.value = entry.isIntersecting }, { threshold: 0.6 })
watch(
  () => props.onScreen && inView.value && pageVisibility.value === 'visible' && !!unseenStore.unseen[props.migraine.id],
  (showing, _was, onCleanup) => {
    if (!showing) return
    const timer = setTimeout(() => unseenStore.markSeen(props.migraine.id), SEEN_AFTER_MS)
    onCleanup(() => clearTimeout(timer))
  },
  { immediate: true },
)

const dateLabel = computed(() => formatDateWithYear(props.migraine.date))
const recent = computed(() => {
  const now = new Date()
  const yesterday = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  return props.migraine.date >= yesterday ? formatRelative(props.migraine.date) : ''
})

const intensityColorValue = computed(() =>
  props.migraine.intensiteParDefaut ? 'var(--color-muted)' : intensityColorFn(props.migraine.intensite),
)
const zoneLabel = computed(() => zoneLabelFn(props.migraine.zone))

const missingCount = computed(() =>
  stepMissingCount('when', props.migraine) + stepMissingCount('zone', props.migraine)
)

const incompleteTooltip = computed(() => {
  const parts = []
  if (isEndMissing(props.migraine)) parts.push('heure de fin à renseigner')
  if (stepMissingCount('zone', props.migraine) > 0) parts.push('zone non renseignée')
  return 'À compléter : ' + parts.join(', ')
})
</script>

<style scoped>
.migraine-card {
  position: relative;
  text-align: left;
  background: var(--color-surface);
  border-radius: 0.75rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  display: flex;
  overflow: hidden;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  border: 1px solid transparent;
}
.migraine-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  border-color: var(--color-accent);
}
.gutter {
  width: 4px;
  flex-shrink: 0;
}
.card-body {
  flex: 1;
  min-width: 0;
  padding: 0.75rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.date {
  border: none;
  background: none;
  padding: 0;
  color: var(--color-text);
  font: inherit;
  font-weight: 700;
  font-size: 0.95rem;
  text-align: left;
  cursor: pointer;
  outline: none;
}
/* Le bouton de la date s'étend à toute la carte ; « Terminer » et l'infobulle restent au-dessus. */
.date::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 0.75rem;
}
.date:focus-visible::after {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
.end-btn,
.dup-link,
.card-incomplete :deep(*) {
  position: relative;
  z-index: 1;
}
.date-relative,
.intensity-none {
  font-weight: 400;
  font-size: 0.8rem;
  color: var(--color-muted);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}
.time {
  font-size: 0.8rem;
  color: var(--color-muted);
}
.intensity-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.15rem 0.4rem;
  border-radius: 0.75rem;
  color: #1c1726;
}
.card-duration {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.duration {
  font-size: 0.82rem;
  color: var(--color-muted);
}
.migraine-card--news {
  border-color: var(--color-accent);
}
.badge-news {
  font-size: 0.72rem;
  padding: 0.1rem 0.5rem;
  border-radius: 1rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-weight: 600;
}
.badge-ongoing {
  white-space: nowrap;
  font-size: 0.72rem;
  padding: 0.1rem 0.5rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-warning) 22%, transparent);
  border: 1px solid var(--color-warning);
  color: var(--color-text);
  font-weight: 600;
}
.end-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 2.75rem;
  padding: 0 0.85rem;
  border-radius: 1.5rem;
  border: 1px solid var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 10%, transparent);
  color: var(--color-accent);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
.dup-link {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  padding: 0 0.85rem;
  border: 1px solid var(--color-info);
  border-radius: 1.5rem;
  background: color-mix(in srgb, var(--color-info) 10%, transparent);
  color: var(--color-text);
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
}
.badge-avortee {
  font-size: 0.75rem;
  padding: 0.1rem 0.45rem;
  border-radius: 1rem;
  background: var(--color-success);
  color: var(--color-success-contrast);
  font-weight: 600;
}
.card-details {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.detail-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
}
.detail-label {
  color: var(--color-muted);
  flex-shrink: 0;
  min-width: 4.5rem;
}
.detail-value {
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
.pill {
  font-size: 0.75rem;
  padding: 0.1rem 0.4rem;
  border-radius: 1rem;
  background: var(--color-bg);
  color: var(--color-muted);
  border: 1px solid var(--color-muted);
}
.card-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  padding-top: 0.25rem;
  border-top: 1px solid var(--color-bg);
  margin-top: 0.1rem;
}
.footer-tag {
  font-size: 0.75rem;
  color: var(--color-muted);
  padding: 0.1rem 0.4rem;
  border-radius: 1rem;
  background: var(--color-bg);
}
.footer-more {
  font-size: 0.75rem;
  color: var(--color-muted);
}
.card-incomplete {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.2rem;
}
.incomplete-icon {
  color: var(--color-muted);
  flex-shrink: 0;
  margin-left: auto;
}
</style>
