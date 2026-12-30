<template>
  <div ref="rootRef" class="list-view">
    <h1>Mes crises</h1>

    <div v-if="migraines.migraines.length === 0" class="empty-state">
      <p>
        Aucune crise enregistrée pour le moment. Note ta première crise pour
        commencer à suivre tes statistiques.
      </p>
      <button class="cta-btn" @click="addFormOpen = true">
        Noter une crise
      </button>
    </div>

    <template v-else>
      <DuplicatesNotice :count="migraines.duplicates.length" class="list-duplicates" @open="openDuplicates()" />

      <div class="filters">
        <div class="search">
          <Search :size="18" class="search-icon" aria-hidden="true" />
          <input
            v-model="filters.keyword"
            type="search"
            class="filter-input"
            placeholder="Rechercher"
            aria-label="Rechercher par médicament, note, symptôme, déclencheur ou zone"
          />
        </div>
        <button type="button" class="filter-btn" :class="{ active: chips.length }" @click="filtersOpen = true">
          <SlidersHorizontal :size="18" />
          Filtrer
          <span v-if="chips.length" class="filter-badge" :aria-label="plural(chips.length, 'filtre actif', 'filtres actifs')">{{ chips.length }}</span>
        </button>
        <NewsNotice :on-screen="onScreen" @show="showNextNews" />
      </div>

      <div v-if="isFiltered" class="active-filters">
        <span class="result-count" role="status">
          {{ filtered.length }} sur {{ plural(sorted.length, "crise") }}
        </span>
        <button
          v-for="c in chips"
          :key="c.key"
          type="button"
          class="chip"
          :aria-label="`Retirer le filtre ${c.label}`"
          @click="c.remove()"
        >
          {{ c.label }}
          <X :size="14" />
        </button>
      </div>

      <div v-if="filtered.length === 0" class="empty-state">
        <p>Aucun résultat pour ces filtres.</p>
        <button class="cta-btn" @click="resetFilters">
          Réinitialiser les filtres
        </button>
      </div>

      <template v-else>
        <section v-for="g in months" :key="g.month">
          <h2 class="month-title">
            {{ formatMonth(g.month) }}
            <span class="month-count">{{ plural(g.items.length, "crise") }}</span>
          </h2>
          <ul class="migraine-grid">
            <MigraineListItem
              v-for="m in g.items"
              :key="m.id"
              :data-migraine="m.id"
              :migraine="m"
              :on-screen="onScreen"
              :duplicated="duplicatedIds.has(m.id)"
              @compare="openDuplicates(m.id)"
              @click="editId = m.id"
              @end="ending = m"
            />
          </ul>
        </section>
      </template>
    </template>

    <ListFiltersSheet
      v-if="filtersOpen"
      v-model="filters"
      :migraines="sorted"
      :count="filtered.length"
      @reset="resetFilters"
      @close="filtersOpen = false"
    />
    <DuplicatesSheet v-if="duplicatesOpen" :focus-id="focusId" @close="duplicatesOpen = false" />
    <MigraineFormModal v-if="editId" :edit-id="editId" @close="editId = null" />
    <EndMigraineSheet v-if="ending" :migraine="ending" @close="ending = null" />
    <MigraineFormModal v-if="addFormOpen" @close="addFormOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Search, SlidersHorizontal, X } from "lucide-vue-next";
import DuplicatesNotice from "../components/DuplicatesNotice.vue";
import DuplicatesSheet from "../components/DuplicatesSheet.vue";
import ListFiltersSheet from "../components/ListFiltersSheet.vue";
import MigraineFormModal from "../components/MigraineForm/MigraineFormModal.vue";
import NewsNotice from "../components/NewsNotice.vue";
import MigraineListItem from "../components/MigraineListItem.vue";
import EndMigraineSheet from "../components/EndMigraineSheet.vue";
import type { Migraine } from "../types/migraine";
import { useMigrainesStore } from "../stores/migraines";
import { useUnseenStore } from "../stores/unseen";
import { formatMonth } from "../utils/date";
import { plural } from "../utils/text";
import {
  CHOICE_KEYS,
  emptyFilters,
  filterChoices,
  filterMigraines,
  periodLabel,
  type ListFilters,
} from "../utils/migraineFilters";

const migraines = useMigrainesStore();
const unseen = useUnseenStore();
const route = useRoute();
const rootRef = ref<HTMLElement | null>(null);
/** Cette page reste montée derrière les autres. */
const onScreen = computed(() => route.name === "liste");
const editId = ref<string | null>(null);
const addFormOpen = ref(false);
const ending = ref<Migraine | null>(null);
const filters = ref<ListFilters>(emptyFilters());
const filtersOpen = ref(false);
const duplicatesOpen = ref(false);
const focusId = ref<string | undefined>();

const duplicatedIds = computed(
  () => new Set(migraines.duplicates.flat().map((m) => m.id)),
);

function openDuplicates(id?: string) {
  focusId.value = id;
  duplicatesOpen.value = true;
}

const sorted = computed(() =>
  [...migraines.migraines].sort((a, b) =>
    a.date + a.heureDebut < b.date + b.heureDebut ? 1 : -1,
  ),
);

const filtered = computed(() => filterMigraines(sorted.value, filters.value));

/** Filtres actifs, chacun retirable d'un appui (la recherche garde son propre champ). */
const chips = computed(() => {
  const f = filters.value;
  const list: { key: string; label: string; remove: () => void }[] = [];
  const period = periodLabel(f);
  if (period) {
    list.push({
      key: "periode",
      label: period,
      remove: () => Object.assign(f, { periode: "", dateFrom: "", dateTo: "" }),
    });
  }
  for (const key of CHOICE_KEYS) {
    if (!f[key].length) continue;
    const labels = new Map(filterChoices(sorted.value, f, key).map((c) => [c.value, c.label]));
    for (const value of f[key]) {
      list.push({
        key: `${key}:${value}`,
        label: labels.get(value) ?? value,
        remove: () => (f[key] = f[key].filter((v) => v !== value)),
      });
    }
  }
  return list;
});
const isFiltered = computed(() => chips.value.length > 0 || !!filters.value.keyword.trim());

const months = computed(() => {
  const groups: { month: string; items: Migraine[] }[] = [];
  for (const m of filtered.value) {
    const month = m.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last?.month === month) last.items.push(m);
    else groups.push({ month, items: [m] });
  }
  return groups;
});

function resetFilters() {
  filters.value = emptyFilters();
}

// En quittant la liste, ce qui y a été vu n'est plus signalé.
watch(onScreen, (shown) => {
  if (!shown) unseen.clearHighlights();
});

/** Amène à l'écran la première crise non vue, quitte à retirer les filtres qui la cachent. */
async function showNextNews() {
  const isNews = (m: Migraine) => !!unseen.unseen[m.id];
  if (!filtered.value.some(isNews)) resetFilters();
  const next = filtered.value.find(isNews);
  if (!next) return;
  await nextTick();
  rootRef.value
    ?.querySelector(`[data-migraine="${CSS.escape(next.id)}"]`)
    ?.scrollIntoView({ block: "center" });
}
</script>

<style scoped>
.list-view {
  padding: 1rem 1.5rem;
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 1rem;
  max-width: 480px;
  margin: 3rem auto;
}
.cta-btn {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border: none;
  border-radius: 0.5rem;
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
  cursor: pointer;
}
h1 {
  margin: 0 0 0.75rem;
  font-size: 1.5rem;
  letter-spacing: normal;
  text-align: left;
}
.list-duplicates {
  margin-bottom: 0.75rem;
}
.filters {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  gap: 0.5rem;
  padding: 0.5rem 0;
  background: var(--color-bg);
}
.search {
  position: relative;
  flex: 1;
  min-width: 0;
}
.search-icon {
  position: absolute;
  top: 50%;
  left: 0.75rem;
  transform: translateY(-50%);
  color: var(--color-muted);
  pointer-events: none;
}
.filter-input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem 0.5rem 2.4rem;
  border-radius: 0.75rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 55%, transparent);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 1rem;
  box-sizing: border-box;
}
.filter-btn,
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 55%, transparent);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}
.filter-btn {
  flex-shrink: 0;
  padding: 0 0.9rem;
  border-radius: 0.75rem;
}
.filter-btn.active,
.chip {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 12%, var(--color-surface));
}
.filter-badge {
  min-width: 1.35rem;
  border-radius: 1rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.35rem;
  text-align: center;
}
.active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  padding-top: 0.25rem;
}
.chip {
  padding: 0 0.75rem;
  border-radius: 1.5rem;
  font-size: 0.85rem;
}
.result-count {
  margin-right: 0.35rem;
  color: var(--color-muted);
  font-size: 0.88rem;
}
.month-title {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  margin: 1.25rem 0 0.6rem;
  font-size: 1.05rem;
  font-weight: 600;
  letter-spacing: normal;
}
.month-count {
  font-size: 0.85rem;
  font-weight: 400;
  color: var(--color-muted);
}
.migraine-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
}
@media (min-width: 768px) {
  .migraine-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (min-width: 1280px) {
  .migraine-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
