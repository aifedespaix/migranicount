<template>
  <button v-if="visible" type="button" class="news-notice" @click="$emit('show')">
    <ArrowUpDown :size="16" aria-hidden="true" />
    Voir {{ plural(unseen.count, 'crise non vue', 'crises non vues') }}
  </button>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { ArrowUpDown } from 'lucide-vue-next'
import { useUnseenStore } from '../stores/unseen'
import { plural } from '../utils/text'

const props = defineProps<{ onScreen: boolean }>()
defineEmits<{ show: [] }>()
const unseen = useUnseenStore()

/** Laisse aux nouveautés déjà à l'écran le temps de compter comme vues : seules les autres ont besoin d'un raccourci. */
const DELAY_MS = 1500
const visible = ref(false)
watch(
  () => props.onScreen && unseen.count > 0,
  (pending, _was, onCleanup) => {
    visible.value = false
    if (!pending) return
    const timer = setTimeout(() => { visible.value = true }, DELAY_MS)
    onCleanup(() => clearTimeout(timer))
  },
  { immediate: true },
)
</script>

<style scoped>
/* Posée sur la liste, sans la décaler. */
.news-notice {
  position: absolute;
  top: calc(100% + 0.25rem);
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0 1.1rem;
  border: none;
  border-radius: 1.5rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.news-notice:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
