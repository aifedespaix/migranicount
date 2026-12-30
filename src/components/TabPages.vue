<template>
  <div ref="rootRef" class="tab-pages">
    <section
      v-for="(tab, i) in TABS"
      :key="tab.name"
      :ref="(el) => { pages[i] = el as HTMLElement | null }"
      class="tab-page"
      :class="{ 'tab-page--hidden': !isShown(i), 'tab-page--settling': motion.settling }"
      :style="pageStyle(i)"
      :aria-label="tab.label"
      :inert="i !== current"
    >
      <component :is="views[tab.name]" v-if="mounted.has(i)" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CatalogView from '../views/CatalogView.vue'
import ListView from '../views/ListView.vue'
import ProfileView from '../views/ProfileView.vue'
import SettingsView from '../views/SettingsView.vue'
import StatsView from '../views/StatsView.vue'
import { hasOpenOverlay } from '../composables/useOverlay'
import { tabMotion as motion } from '../composables/useTabMotion'
import { useSettingsStore } from '../stores/settings'
import { TABS, tabIndex, type TabName } from '../navigation'
import { canScrollHorizontally, gestureAxis, shouldChangePage } from '../utils/swipe'

// Les pages restent montées : la voisine est prête à suivre le doigt, et chacune garde ses filtres
// et sa saisie.
const views: Record<TabName, Component> = {
  settings: SettingsView,
  catalogue: CatalogView,
  stats: StatsView,
  liste: ListView,
  profil: ProfileView,
}

/** À garder égal à la durée de `.tab-page--settling`. */
const SETTLE_MS = 260
/** Écran large : la barre du bas et le balayage disparaissent, le menu est vertical. */
const wide = window.matchMedia('(min-width: 768px)')

const route = useRoute()
const router = useRouter()
const settings = useSettingsStore()

const rootRef = ref<HTMLElement | null>(null)
const pages: (HTMLElement | null)[] = []
const mounted = reactive(new Set<number>())
const current = computed(() => tabIndex(route.name))

function isShown(i: number): boolean {
  return i === motion.from || i === motion.to
}

function pageStyle(i: number) {
  // Au repos, aucun transform : il piégerait les fenêtres en position fixe ouvertes par la page.
  if (motion.offset === 0 && motion.to === null && !motion.settling) return undefined
  if (i === motion.from) return { transform: `translateX(${motion.offset * 100}%)` }
  if (i === motion.to) return { transform: `translateX(${(motion.offset + motion.dir) * 100}%)` }
  return undefined
}

// ─── Mouvement ──────────────────────────────────────────────────────────────

let settleTimer: ReturnType<typeof setTimeout> | undefined
/** Page sur laquelle le mouvement en cours va s'arrêter. */
let landing: number | null = null
/** Dernière page du menu affichée, y compris pendant une saisie ouverte par-dessus. */
let lastTab = -1

/** Une page du menu s'ouvre en haut. Au retour d'une saisie, celle qu'on avait quittée garde sa place.
 *  À appeler avant qu'elle soit visible, pour qu'elle ne saute pas sous le doigt. */
function openAtTop(i: number) {
  if (i >= 0 && i !== lastTab) pages[i]?.firstElementChild?.scrollTo({ top: 0, behavior: 'instant' })
}

function rest(i: number) {
  clearTimeout(settleTimer)
  if (i >= 0) lastTab = i
  landing = null
  motion.from = i
  motion.to = null
  motion.offset = 0
  motion.settling = false
}

function settle(target: number) {
  clearTimeout(settleTimer)
  landing = target
  motion.settling = true
  motion.offset = target === motion.from ? 0 : -motion.dir
  settleTimer = setTimeout(() => rest(target), SETTLE_MS)
}

function finishNow() {
  if (landing !== null) rest(landing)
}

function noMotion(): boolean {
  return (
    settings.resolvedTheme === 'migraine' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** À la souris, rien ne suit le doigt : la page cède la place sur place, dans un fondu court. */
function fadeTo(i: number) {
  const leaving = pages[motion.from]
  const entering = pages[i]
  rest(i)
  if (typeof entering?.animate !== 'function') return
  fades.forEach((a) => a.cancel())
  fades = [
    entering.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, delay: 60, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' },
    ),
  ]
  if (leaving) {
    fades.push(leaving.animate(
      [{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }],
      { duration: 80 },
    ))
  }
}
let fades: Animation[] = []

async function slideTo(i: number) {
  finishNow()
  openAtTop(i)
  mounted.add(i)
  if (i < 0 || motion.from < 0 || noMotion()) {
    rest(i)
    return
  }
  if (wide.matches) {
    fadeTo(i)
    return
  }
  motion.to = i
  motion.dir = i > motion.from ? 1 : -1
  motion.offset = 0
  await nextTick()
  // Une autre navigation a pu passer devant.
  if (motion.to !== i || motion.settling) return
  // Force la position de départ avant de lancer la transition.
  void rootRef.value?.offsetWidth
  settle(i)
}

mounted.add(current.value)
rest(current.value)

watch(current, (i) => {
  // Après un balayage, la page est déjà en route.
  if (landing === i) return
  drag = null
  void slideTo(i)
})

// ─── Balayage ───────────────────────────────────────────────────────────────

interface Drag {
  x: number
  y: number
  target: Element
  locked: boolean
  lastX: number
  lastT: number
  velocity: number
}
let drag: Drag | null = null

function onStart(e: TouchEvent) {
  if (drag?.locked) {
    cancelDrag()
    return
  }
  drag = null
  const target = e.target as Element
  if (e.touches.length !== 1 || current.value < 0 || hasOpenOverlay()) return
  if (wide.matches) return
  if (target.closest('input, textarea, select, [contenteditable]')) return
  const { clientX: x, clientY: y } = e.touches[0]
  drag = { x, y, target, locked: false, lastX: x, lastT: e.timeStamp, velocity: 0 }
}

function onMove(e: TouchEvent) {
  if (!drag) return
  const { clientX, clientY } = e.touches[0]
  const dx = clientX - drag.x

  if (!drag.locked) {
    const axis = gestureAxis(dx, clientY - drag.y)
    if (axis === null) return
    if (axis === 'y' || canScrollHorizontally(drag.target, rootRef.value!, dx)) {
      drag = null
      return
    }
    finishNow()
    drag.locked = true
  }
  if (e.cancelable) e.preventDefault()

  const dt = e.timeStamp - drag.lastT
  if (dt > 0) {
    drag.velocity = (clientX - drag.lastX) / dt
    drag.lastX = clientX
    drag.lastT = e.timeStamp
  }

  const dir = dx < 0 ? 1 : -1
  const neighbour = motion.from + dir
  const ratio = dx / (rootRef.value?.clientWidth || 1)
  if (neighbour < 0 || neighbour >= TABS.length) {
    // Au bord : la page résiste, sans rien découvrir.
    motion.to = null
    motion.offset = ratio * 0.15
    return
  }
  if (motion.to !== neighbour) openAtTop(neighbour)
  mounted.add(neighbour)
  motion.dir = dir
  motion.to = neighbour
  motion.offset = Math.max(-1, Math.min(1, ratio))
}

async function onEnd(e: TouchEvent) {
  const d = drag
  drag = null
  if (!d?.locked) return
  // Un doigt immobile avant de se lever n'a plus d'élan.
  const velocity = e.timeStamp - d.lastT > 80 ? 0 : d.velocity
  const to = motion.to
  if (to === null || !shouldChangePage(motion.offset, velocity)) {
    settle(motion.from)
    return
  }
  settle(to)
  const failure = await router.push({ name: TABS[to].name })
  if (failure && current.value !== to) void slideTo(current.value)
}

function cancelDrag() {
  const locked = drag?.locked
  drag = null
  if (locked) settle(motion.from)
}

/** Remonte en haut de la page affichée. */
function scrollToTop() {
  pages[current.value]?.firstElementChild?.scrollTo({ top: 0, behavior: noMotion() ? 'auto' : 'smooth' })
}
defineExpose({ scrollToTop })

/** Prépare les autres pages une par une, quand l'appli n'a rien de mieux à faire. */
function mountOthers() {
  const next = TABS.findIndex((_, i) => !mounted.has(i))
  if (next < 0) return
  mounted.add(next)
  whenIdle(mountOthers)
}
function whenIdle(run: () => void) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 })
  else setTimeout(run, 300)
}

onMounted(() => {
  const el = rootRef.value!
  el.addEventListener('touchstart', onStart, { passive: true })
  // Non passif : une fois le balayage reconnu, le navigateur ne doit plus défiler ni cliquer.
  el.addEventListener('touchmove', onMove, { passive: false })
  el.addEventListener('touchend', onEnd)
  el.addEventListener('touchcancel', cancelDrag)
  whenIdle(mountOthers)
})
onUnmounted(() => clearTimeout(settleTimer))
</script>

<style scoped>
.tab-pages {
  position: absolute;
  inset: 0;
  overflow: hidden;
  touch-action: pan-y;
}
.tab-page {
  position: absolute;
  inset: 0;
}
.tab-page--hidden {
  visibility: hidden;
}
.tab-page--settling {
  transition: transform 0.26s cubic-bezier(0.2, 0.7, 0.2, 1);
}
</style>
