<template>
  <div v-if="open" class="side-scrim" @click="open = false"></div>
  <nav class="side-nav" :class="{ 'side-nav--open': open }" aria-label="Menu principal" @keydown.esc="open = false">
    <button
      type="button"
      class="side-item side-toggle"
      :aria-expanded="open"
      :aria-label="open ? 'Replier le menu' : 'Déplier le menu'"
      :title="open ? 'Replier le menu' : 'Déplier le menu'"
      @click="open = !open"
    >
      <component :is="open ? PanelLeftClose : PanelLeftOpen" :size="22" class="side-icon" aria-hidden="true" />
      <span class="side-label">Replier</span>
    </button>
    <RouterLink :to="{ name: 'stats' }" class="side-brand" @click="open = false">
      <img src="/icons/favicon-32.png" alt="" class="brand-icon" />
      <span class="side-label">Migracount</span>
    </RouterLink>

    <button type="button" class="side-item side-add" :title="addLabel" @click="add">
      <component :is="hasDraft ? PencilLine : Plus" :size="22" class="side-icon" aria-hidden="true" />
      <span class="side-label">{{ addLabel }}</span>
    </button>

    <template v-for="(group, g) in groups" :key="g">
      <div v-if="g > 0" class="side-gap"></div>
      <RouterLink
        v-for="tab in group"
        :key="tab.name"
        :to="{ name: tab.name }"
        class="side-item side-link"
        :title="tab.label"
        @click="open = false"
      >
        <span class="side-icon">
          <component :is="tab.icon" :size="22" aria-hidden="true" />
          <span v-if="tab.name === 'profil' && syncAlert" class="side-alert"></span>
          <NewsBadge v-if="tab.name === 'liste'" class="side-news" />
        </span>
        <span class="side-label">{{ tab.label }}</span>
        <span v-if="tab.name === 'profil' && syncAlert" class="sr-only">, synchronisation à vérifier</span>
      </RouterLink>
    </template>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { PanelLeftClose, PanelLeftOpen, PencilLine, Plus } from 'lucide-vue-next'
import { SIDEBAR_FOOT, SIDEBAR_MAIN, tabByName } from '../navigation'
import NewsBadge from './NewsBadge.vue'
import { useSyncAlert } from '../composables/useSyncLabel'

const props = defineProps<{ hasDraft?: boolean }>()
const emit = defineEmits<{ add: [] }>()

const groups = [SIDEBAR_MAIN.map(tabByName), SIDEBAR_FOOT.map(tabByName)]
const syncAlert = useSyncAlert()
/** Écran moyen seulement : le menu déplié passe par-dessus la page. Sur grand écran il l'est toujours. */
const open = ref(false)
const addLabel = computed(() => (props.hasDraft ? 'Reprendre la saisie' : 'Ajouter une crise'))

function add() {
  open.value = false
  emit('add')
}
</script>

<style scoped>
.side-nav {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 25;
  width: var(--side-nav-w);
  display: none;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem 0.75rem 0.75rem;
  box-sizing: border-box;
  overflow: hidden auto;
  background: var(--color-surface);
  border-right: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
  transition: width 0.2s ease;
}
.side-nav--open {
  width: 15rem;
  box-shadow: 0 0 30px rgba(0, 0, 0, 0.25);
}
.side-scrim {
  position: fixed;
  inset: 0;
  z-index: 24;
  background: rgba(0, 0, 0, 0.35);
}
.side-item,
.side-brand {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  box-sizing: border-box;
  border: none;
  border-radius: 0.75rem;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: 0.95rem;
  text-align: left;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.side-item:hover {
  color: var(--color-text);
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
.side-item:focus-visible,
.side-brand:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
.side-icon {
  position: relative;
  flex-shrink: 0;
  display: grid;
  width: 22px;
}
.side-label {
  opacity: 0;
  transition: opacity 0.15s ease;
}
.side-nav--open .side-label {
  opacity: 1;
}
.side-brand {
  display: none;
  color: var(--color-text);
  font-size: 1.1rem;
  font-weight: 700;
}
.brand-icon {
  width: 24px;
  height: 24px;
  border-radius: 5px;
}
.side-add,
.side-add:hover {
  margin: 0.5rem 0 0.75rem;
  min-height: 3rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-weight: 600;
}
.side-add:hover {
  filter: brightness(1.06);
}
.side-add:focus-visible {
  outline-color: var(--color-text);
}
.side-link.router-link-active {
  color: var(--color-text);
  font-weight: 600;
  background: color-mix(in srgb, var(--color-accent) 16%, transparent);
}
.side-link.router-link-active .side-icon {
  color: var(--color-accent);
}
.side-gap {
  flex: 1;
}
.side-news {
  top: -0.5rem;
  left: 0.75rem;
}
.side-alert {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  background: var(--color-danger);
  border: 2px solid var(--color-surface);
}
@media (min-width: 768px) {
  .side-nav { display: flex; }
}
@media (min-width: 1280px) {
  .side-nav { box-shadow: none; }
  .side-label { opacity: 1; }
  .side-brand { display: flex; }
  .side-toggle,
  .side-scrim { display: none; }
}
@media (max-width: 767px) {
  .side-scrim { display: none; }
}
</style>
