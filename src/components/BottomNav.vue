<template>
  <nav class="bottom-nav" aria-label="Menu principal">
    <span
      class="nav-marker"
      :class="{ 'nav-marker--settling': tabMotion.settling, 'nav-marker--off': tabPosition < 0 }"
      :style="{ transform: `translateX(${Math.max(0, tabPosition) * 100}%)` }"
      aria-hidden="true"
    ></span>
    <RouterLink
      v-for="tab in TABS"
      :key="tab.name"
      :to="{ name: tab.name }"
      class="nav-item"
      :class="{ 'nav-item--main': tab.name === 'stats' }"
      @click="route.name === tab.name && $emit('reselect')"
    >
      <span class="nav-icon">
        <component :is="tab.icon" :size="tab.name === 'stats' ? 26 : 22" aria-hidden="true" />
        <span v-if="tab.name === 'profil' && syncAlert" class="nav-alert"></span>
        <NewsBadge v-if="tab.name === 'liste'" class="nav-news" />
      </span>
      <span class="nav-label">{{ tab.label }}</span>
      <span v-if="tab.name === 'profil' && syncAlert" class="sr-only">, synchronisation à vérifier</span>
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { TABS } from '../navigation'
import { tabMotion, tabPosition } from '../composables/useTabMotion'
import NewsBadge from './NewsBadge.vue'
import { useSyncAlert } from '../composables/useSyncLabel'

defineEmits<{ reselect: [] }>()

const route = useRoute()
const syncAlert = useSyncAlert()
</script>

<style scoped>
.bottom-nav {
  position: fixed;
  inset: auto 0 0;
  z-index: 10;
  display: flex;
  height: var(--bottom-nav-h);
  padding-bottom: env(safe-area-inset-bottom);
  box-sizing: border-box;
  background: var(--color-surface);
  box-shadow: 0 -1px 0 color-mix(in srgb, var(--color-muted) 22%, transparent),
    0 -6px 20px rgba(0, 0, 0, 0.06);
}
.nav-item {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 0.2rem;
  padding-bottom: 0.45rem;
  color: var(--color-muted);
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;
}
.nav-icon {
  position: relative;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 3.25rem;
  height: 2rem;
  transition: color 0.2s ease;
}
.nav-label {
  font-size: 0.75rem;
  line-height: 1.2;
}
.nav-item.router-link-active {
  color: var(--color-text);
}
.nav-item.router-link-active .nav-label {
  font-weight: 600;
}
.nav-item.router-link-active .nav-icon {
  color: var(--color-accent);
}
.nav-item:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -3px;
  border-radius: 0.5rem;
}

/* Repère : il glisse d'un onglet à l'autre en même temps que les pages. */
.nav-marker {
  position: absolute;
  left: 0;
  top: 0.55rem;
  width: 20%;
  height: 2rem;
}
.nav-marker::before {
  content: '';
  display: block;
  width: 3.25rem;
  height: 100%;
  margin: 0 auto;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-accent) 18%, transparent);
}
.nav-marker--settling {
  transition: transform 0.26s cubic-bezier(0.2, 0.7, 0.2, 1);
}
.nav-marker--off {
  opacity: 0;
}

/* Page principale : un bouton rond qui dépasse de la barre. */
.nav-item--main .nav-icon {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-accent);
  box-shadow: inset 0 0 0 2px var(--color-accent), 0 0 0 0.3rem var(--color-surface);
  transition: background 0.2s ease, color 0.2s ease;
}
.nav-item--main.router-link-active .nav-icon {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}
.nav-news {
  top: -0.1rem;
  left: 50%;
  margin-left: 0.3rem;
}
.nav-alert {
  position: absolute;
  top: 0;
  right: 0.7rem;
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 50%;
  background: var(--color-danger);
  border: 2px solid var(--color-surface);
}
@media (min-width: 768px) {
  .bottom-nav { display: none; }
}
</style>
