<template>
  <div class="tag-picker">
    <div class="pill-group" role="group" :aria-label="label">
      <button
        v-for="tag in visible"
        :key="tag.id"
        type="button"
        class="pill-btn tag-btn"
        :class="{ active: isSelected(tag) }"
        :aria-pressed="isSelected(tag)"
        @click="toggle(tag)"
      >
        {{ tag.nom }}
      </button>
      <button v-if="hiddenCount" type="button" class="pill-btn tag-btn tag-more" @click="showAll = true">+{{ hiddenCount }} autres</button>
      <p v-if="query.trim() && !shown.matches.length" class="tag-none">Pas encore dans ton catalogue.</p>
    </div>
    <slot />
    <form class="add-form" :class="{ inline }" @submit.prevent="submit">
      <div class="add-input-group">
        <input
          v-model="query"
          :placeholder="placeholder"
          :aria-label="placeholder"
          class="add-input"
          autocomplete="off"
          autocapitalize="sentences"
          enterkeyhint="done"
        />
        <button type="submit" class="add-btn" :disabled="!query.trim()">
          <Plus :size="15" />
          {{ shown.exact ? 'Choisir' : 'Ajouter' }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Plus } from 'lucide-vue-next'
import { capitalizeFirstLetter } from '../../utils/text'
import { matchTags } from './tagOrder'
import type { CatalogTag } from '../../types/migraine'

const props = defineProps<{
  /** Catalogue, déjà trié. L'ordre ne doit pas bouger pendant la saisie. */
  tags: CatalogTag[]
  label: string
  placeholder: string
  /** Ajoute au catalogue et renvoie le tag créé. */
  create: (nom: string) => CatalogTag
  /** Les choisis sont affichés ailleurs. */
  hideSelected?: boolean
  /** Nombre d'éléments montrés avant « autres ». */
  limit?: number
  /** Champ d'ajout à sa place dans la page, au lieu de rester en bas de l'écran. */
  inline?: boolean
}>()
const selected = defineModel<CatalogTag[]>({ required: true })

const query = ref('')

/** Un tag retiré du catalogue mais présent sur la crise reste visible, sinon on ne pourrait plus l'enlever. */
const known = [...selected.value]
const all = computed(() => {
  const ids = new Set(props.tags.map((t) => t.id))
  return [...props.tags, ...known.filter((t) => !ids.has(t.id))]
})
const shown = computed(() => matchTags(query.value, all.value))

const showAll = ref(false)
const available = computed(() => shown.value.matches.filter((t) => !props.hideSelected || !isSelected(t)))
const visible = computed(() =>
  props.limit && !showAll.value && !query.value.trim() ? available.value.slice(0, props.limit) : available.value,
)
const hiddenCount = computed(() => available.value.length - visible.value.length)

function isSelected(tag: CatalogTag): boolean {
  return selected.value.some((t) => t.id === tag.id)
}

function toggle(tag: CatalogTag) {
  selected.value = isSelected(tag) ? selected.value.filter((t) => t.id !== tag.id) : [...selected.value, tag]
  query.value = ''
}

function submit() {
  const nom = capitalizeFirstLetter(query.value.trim())
  if (!nom) return
  const tag = shown.value.exact ?? props.create(nom)
  if (!isSelected(tag)) selected.value = [...selected.value, tag]
  query.value = ''
}
</script>

<style scoped>
.tag-picker {
  display: flex;
  flex-direction: column;
}
.pill-group {
  margin-bottom: 0;
  padding-bottom: 1.25rem;
}
.tag-btn {
  min-height: 2.75rem;
  padding-inline: 1.1rem;
  font-size: 0.95rem;
}
.tag-none {
  margin: 0;
  font-size: 0.9rem;
  color: var(--color-muted);
}
.add-form {
  position: sticky;
  bottom: -1.25rem;
  margin: 0 -1.5rem -1.25rem;
  padding: 0.75rem 1.5rem 1.25rem;
  background: var(--color-surface);
}
.add-form.inline {
  position: static;
  margin: 0;
  padding: 0;
}
.tag-more {
  border-style: dashed;
  color: var(--color-accent);
}
.add-input-group {
  display: flex;
  align-items: stretch;
  min-height: 2.9rem;
  border: 1.5px solid color-mix(in srgb, var(--color-muted) 60%, transparent);
  border-radius: 0.7rem;
  background: var(--color-bg);
  overflow: hidden;
}
.add-input-group:focus-within {
  border-color: var(--color-accent);
}
.add-input {
  flex: 1;
  min-width: 0;
  padding: 0 0.75rem;
  border: none;
  background: transparent;
  color: var(--color-text);
  font-family: inherit;
  /* 16px minimum : évite le zoom automatique d'iOS à la prise de focus */
  font-size: 1rem;
}
.add-input:focus {
  outline: none;
}
.add-btn {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
  padding: 0 0.9rem;
  border: none;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}
.add-btn:disabled {
  background: transparent;
  color: var(--color-muted);
  cursor: default;
}
</style>
