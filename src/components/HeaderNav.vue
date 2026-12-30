<template>
  <header class="header-nav">
    <RouterLink :to="{ name: 'stats' }" class="header-brand">
      <img src="/icons/favicon-32.png" alt="" class="brand-icon" />
      <span class="brand-name">Migracount</span>
    </RouterLink>

    <dl v-if="migraines.migraines.length" class="key-stats">
      <div class="key-stat">
        <dt>Dernière crise</dt>
        <dd>{{ formatRelative(stats.lastDate!) }}</dd>
      </div>
      <div class="key-stat">
        <dt>Jours de migraine<span class="key-window">, 30 jours</span></dt>
        <dd>{{ stats.migraineDays }}</dd>
      </div>
      <div class="key-stat" :class="{ 'key-stat--watch': watchMeds }">
        <dt>Jours avec médicament<span class="key-window">, 30 jours</span></dt>
        <dd>
          {{ stats.medicationDays }}
          <span v-if="watchMeds" class="key-note">à surveiller</span>
        </dd>
      </div>
    </dl>

    <div class="header-actions">
      <SoftModeButton />
      <AppTooltip v-if="canInstall" content="Installer l'application" placement="bottom">
        <button type="button" class="icon-btn" aria-label="Installer l'application" @click="install">
          <Download :size="18" />
        </button>
      </AppTooltip>
      <LoginButton v-if="!authStore.isLoggedIn" />
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useNow } from '@vueuse/core'
import { Download } from 'lucide-vue-next'
import AppTooltip from './AppTooltip.vue'
import LoginButton from './LoginButton.vue'
import SoftModeButton from './SoftModeButton.vue'
import { usePwaInstall } from '../composables/usePwaInstall'
import { useAuthStore } from '../stores/auth'
import { useMigrainesStore } from '../stores/migraines'
import { formatRelative } from '../utils/date'
import { keyStats, MEDICATION_WATCH_DAYS } from '../utils/keyStats'

const authStore = useAuthStore()
const migraines = useMigrainesStore()
const { canInstall, install } = usePwaInstall()

// L'appli peut rester ouverte plusieurs jours : la fenêtre de 30 jours suit la date.
const now = useNow({ interval: 60_000 })
const stats = computed(() => keyStats(migraines.migraines, now.value))
const watchMeds = computed(() => stats.value.medicationDays >= MEDICATION_WATCH_DAYS)
</script>

<style scoped>
.header-nav {
  position: fixed;
  inset: 0 0 auto var(--side-nav-w);
  z-index: 20;
  height: var(--header-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  /* En position fixe, 100 % vaut la largeur de l'écran : on en retire le menu. */
  padding-inline: max(1rem, calc((100% - var(--side-nav-w) - var(--page-width)) / 2));
  box-sizing: border-box;
  background: var(--color-surface);
  border-bottom: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
}
.header-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
  text-decoration: none;
  color: inherit;
}
.brand-icon {
  width: 24px;
  height: 24px;
  border-radius: 5px;
}
.brand-name {
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-text);
}
.key-stats {
  display: none;
  gap: 1.75rem;
  margin: 0;
  min-width: 0;
  text-align: left;
}
.key-stat {
  display: flex;
  flex-direction: column;
  white-space: nowrap;
  line-height: 1.3;
}
.key-stat dt {
  font-size: 0.75rem;
  color: var(--color-muted);
}
.key-stat dd {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}
.key-stat--watch dd::before {
  content: '';
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-right: 0.35rem;
  border-radius: 50%;
  background: var(--color-warning);
}
.key-note {
  font-size: 0.75rem;
  font-weight: 400;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-left: auto;
  flex-shrink: 0;
}
.icon-btn {
  background: none;
  border: none;
  color: var(--color-muted);
  cursor: pointer;
  padding: 0;
  min-width: 2.75rem;
  min-height: 2.75rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.4rem;
}
.icon-btn:hover {
  color: var(--color-text);
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
@media (min-width: 768px) {
  .header-nav { padding-inline: max(1.5rem, calc((100% - var(--side-nav-w) - var(--page-width)) / 2)); }
  .key-stats { display: flex; }
  .header-brand { display: none; }
}
@media (max-width: 1023px) {
  .key-stats { gap: 1.25rem; }
  .key-window { display: none; }
}
</style>
