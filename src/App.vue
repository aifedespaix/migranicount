<template>
  <SideNav :has-draft="hasDraft" @add="openForm" />
  <HeaderNav />
  <main class="app-main">
    <!-- Rien ne vient interrompre une saisie : ces avis attendent le retour aux pages du menu. -->
    <template v-if="!isTask">
      <UpdateBanner />
      <SyncBanner />
      <OngoingMigraineBanner />
    </template>
    <div class="app-view">
      <TabPages ref="pagesRef" />
      <div v-if="!isTab" :class="isTask ? 'task-page' : 'legal-page'">
        <RouterView :key="`${String(route.name)}:${route.query.id ?? ''}`" />
      </div>
    </div>
  </main>
  <template v-if="!isTask">
    <AddFab :has-draft="hasDraft" @add="openForm" />
    <BottomNav @reselect="pagesRef?.scrollToTop()" />
  </template>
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
  <AnalyticsNotice v-if="!isTask" />
</template>

<script setup lang="ts">
import { computed, nextTick, ref, onMounted, onUnmounted, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AddFab from './components/AddFab.vue'
import HeaderNav from './components/HeaderNav.vue'
import BottomNav from './components/BottomNav.vue'
import UpdateBanner from './components/UpdateBanner.vue'
import SyncBanner from './components/SyncBanner.vue'
import OngoingMigraineBanner from './components/OngoingMigraineBanner.vue'
import SideNav from './components/SideNav.vue'
import TabPages from './components/TabPages.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import ToastContainer from './components/ToastContainer.vue'
import AnalyticsNotice from './components/AnalyticsNotice.vue'
import { useSettingsStore } from './stores/settings'
import { useAnalytics } from './composables/useAnalytics'
import { hasSavedDraft, clearDraft } from './components/MigraineForm/draft'
import { overlaysSettled } from './composables/useOverlay'
import { pb } from './lib/pocketbase'
import { syncStatus } from './lib/syncStatus'
import { storageKey } from './storage/storage'
import { useMigrainesStore } from './stores/migraines'
import { useUnseenStore } from './stores/unseen'
import { useSync } from './composables/useSync'
import { tabIndex } from './navigation'

useSettingsStore()
useAnalytics()

const sync = useSync()

const TICK_MS = 20_000
const TICKS_PER_MINUTE = 3
const TICKS_WHEN_SYNCED = 5 * TICKS_PER_MINUTE
let ticks = 0
let timer: ReturnType<typeof setInterval> | undefined

function syncIfVisible() {
  if (document.visibilityState !== 'visible') return
  ticks = 0
  void sync.syncNow()
}

/** Rattrape ce que le temps réel aurait manqué. Synchronisation complète chaque minute après un échec,
 *  sinon toutes les 5 ; entre-temps, un contrôle léger, plus fréquent si le temps réel est coupé. */
function onTick() {
  ticks += 1
  const everyMinute = ticks % TICKS_PER_MINUTE === 0
  if (ticks >= TICKS_WHEN_SYNCED || (syncStatus.phase !== 'synced' && everyMinute)) syncIfVisible()
  else if (document.visibilityState === 'visible' && (everyMinute || !pb.realtime.isConnected)) {
    void sync.checkForChanges()
  }
}

/** Un autre onglet a écrit des données : les afficher ici aussi. */
function onStorage(e: StorageEvent) {
  if (e.key === storageKey('migraines')) useMigrainesStore().refresh()
  else if (e.key === storageKey('unseenMigraines')) useUnseenStore().refresh()
}

onMounted(() => {
  syncIfVisible()
  timer = setInterval(onTick, TICK_MS)
  document.addEventListener('visibilitychange', syncIfVisible)
  window.addEventListener('online', syncIfVisible)
  window.addEventListener('storage', onStorage)
})

onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', syncIfVisible)
  window.removeEventListener('online', syncIfVisible)
  window.removeEventListener('storage', onStorage)
})

const route = useRoute()
const router = useRouter()
const isTab = computed(() => route.name === undefined || tabIndex(route.name) >= 0)
const pagesRef = ref<InstanceType<typeof TabPages> | null>(null)
const isTask = computed(() => !!route.meta.task)
watchEffect(() => document.documentElement.classList.toggle('on-task', isTask.value))

const showDraftDialog = ref(false)
const hasDraft = ref(hasSavedDraft())

/** La saisie en cours n'est « à reprendre » qu'une fois sa page quittée. */
const onNewForm = computed(() => route.name === 'crise' && !route.query.id)
watch(onNewForm, async (on) => {
  if (on) {
    hasDraft.value = false
    return
  }
  // Le formulaire range sa saisie en se fermant.
  await nextTick()
  hasDraft.value = hasSavedDraft()
}, { flush: 'post' })

function openForm() {
  if (onNewForm.value) return
  if (hasDraft.value) showDraftDialog.value = true
  else void router.push({ name: 'crise' })
}

async function resumeDraft() {
  showDraftDialog.value = false
  await overlaysSettled()
  void router.push({ name: 'crise' })
}

function startFresh() {
  clearDraft()
  void resumeDraft()
}
</script>

<style scoped>
.app-main {
  margin: var(--header-h) 0 0 var(--side-nav-w);
  height: calc(100dvh - var(--header-h) - var(--bottom-nav-h));
  display: flex;
  flex-direction: column;
}
.app-view {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
}
.legal-page,
.task-page {
  position: absolute;
  inset: 0;
  background: var(--color-bg);
}
.task-page {
  container-type: inline-size;
}
</style>
