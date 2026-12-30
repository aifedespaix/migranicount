<template>
  <HeaderNav @add="openForm" :has-draft="hasDraft" :is-catalog-open="catalogOpen" @catalog="toggleCatalog" />
  <main class="app-main">
    <UpdateBanner />
    <SyncBanner />
    <OngoingMigraineBanner @edit="editId = $event" />
    <div class="app-view" ref="mainRef">
      <RouterView v-slot="{ Component }">
        <Transition :name="pageTransition">
          <component :is="Component" :key="$route.name" />
        </Transition>
      </RouterView>
    </div>
  </main>
  <BottomNav @add="openForm" :has-draft="hasDraft" />
  <MigraineFormModal v-if="formOpen" @close="onFormClose" />
  <MigraineFormModal v-if="editId" :edit-id="editId" @close="editId = null" />
  <CatalogModal v-if="catalogOpen" @close="catalogOpen = false" />
  <ConfirmDialog
    v-if="showDraftDialog"
    title="Reprendre ta saisie ?"
    message="Ta dernière saisie a été interrompue. Tu peux la reprendre, ou noter une autre crise : ce qui a déjà été enregistré reste dans ta liste."
    confirm-label="Reprendre"
    cancel-label="Nouvelle crise"
    safe
    @confirm="resumeDraft"
    @cancel="startFresh"
    @dismiss="showDraftDialog = false"
  />
  <ToastContainer />
  <AnalyticsNotice />
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSwipe } from '@vueuse/core'
import HeaderNav from './components/HeaderNav.vue'
import BottomNav from './components/BottomNav.vue'
import MigraineFormModal from './components/MigraineForm/MigraineFormModal.vue'
import UpdateBanner from './components/UpdateBanner.vue'
import SyncBanner from './components/SyncBanner.vue'
import OngoingMigraineBanner from './components/OngoingMigraineBanner.vue'
import CatalogModal from './components/CatalogModal.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import ToastContainer from './components/ToastContainer.vue'
import AnalyticsNotice from './components/AnalyticsNotice.vue'
import { useSettingsStore } from './stores/settings'
import { useAnalytics } from './composables/useAnalytics'
import { hasSavedDraft, clearDraft } from './components/MigraineForm/draft'
import { syncStatus } from './lib/syncStatus'
import { useSync } from './composables/useSync'

useSettingsStore()
useAnalytics()

const sync = useSync()

const TICK_MS = 60_000
const TICKS_WHEN_SYNCED = 5
let ticks = 0
let timer: ReturnType<typeof setInterval> | undefined

function syncIfVisible() {
  if (document.visibilityState !== 'visible') return
  ticks = 0
  void sync.syncNow()
}

/** Rattrape ce que le temps réel aurait manqué : chaque minute après un échec, sinon toutes les 5. */
function onTick() {
  ticks += 1
  if (syncStatus.phase !== 'synced' || ticks >= TICKS_WHEN_SYNCED) syncIfVisible()
}

onMounted(() => {
  syncIfVisible()
  timer = setInterval(onTick, TICK_MS)
  document.addEventListener('visibilitychange', syncIfVisible)
  window.addEventListener('online', syncIfVisible)
})

onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', syncIfVisible)
  window.removeEventListener('online', syncIfVisible)
})

const router = useRouter()
const formOpen = ref(false)
const catalogOpen = ref(false)
const editId = ref<string | null>(null)
const showDraftDialog = ref(false)
const hasDraft = ref(hasSavedDraft())
const mainRef = ref<HTMLElement | null>(null)
const pageTransition = ref<'slide-next' | 'slide-prev'>('slide-next')

const routeOrder: Record<string, number> = { stats: 0, liste: 1 }

function openForm() {
  if (hasDraft.value) {
    showDraftDialog.value = true
  } else {
    formOpen.value = true
  }
}

function resumeDraft() {
  showDraftDialog.value = false
  formOpen.value = true
}

function startFresh() {
  showDraftDialog.value = false
  clearDraft()
  hasDraft.value = false
  formOpen.value = true
}

function toggleCatalog() {
  catalogOpen.value = !catalogOpen.value
}

function onFormClose() {
  formOpen.value = false
  hasDraft.value = hasSavedDraft()
}

useSwipe(mainRef, {
  onSwipeEnd(_event, direction) {
    if (formOpen.value || catalogOpen.value || editId.value) return
    const currentOrder = routeOrder[router.currentRoute.value.name as string]
    if (currentOrder === undefined) return
    if (direction === 'left' && currentOrder < 1) {
      pageTransition.value = 'slide-next'
      router.push({ name: 'liste' })
    } else if (direction === 'right' && currentOrder > 0) {
      pageTransition.value = 'slide-prev'
      router.push({ name: 'stats' })
    }
  },
})
</script>

<style scoped>
.app-main {
  margin-top: 3.5rem;
  height: calc(100dvh - 3.5rem);
  display: flex;
  flex-direction: column;
}
.app-view {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
}
@media (max-width: 1023px) {
  .app-main {
    height: calc(100dvh - 3.5rem - 3.5rem);
  }
}
</style>

<style>
.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition: transform 0.28s ease, opacity 0.28s ease;
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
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
</style>
