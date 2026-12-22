<template>
  <div class="list-view">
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
      <DuplicatesNotice :migraines="migraines.migraines" class="list-duplicates" />

      <div class="filters">
        <input
          v-model="keyword"
          type="search"
          class="filter-input"
          placeholder="Rechercher"
          aria-label="Rechercher par médicament, note, symptôme, déclencheur ou zone"
        />
        <button
          type="button"
          class="period-toggle"
          :class="{ active: hasPeriod }"
          :aria-expanded="periodOpen"
          aria-controls="period-fields"
          @click="periodOpen = !periodOpen"
        >
          <CalendarDays :size="16" />
          {{ periodLabel }}
        </button>
        <button
          v-if="hasPeriod"
          type="button"
          class="period-clear"
          aria-label="Effacer la période"
          @click="clearPeriod"
        >
          <X :size="18" />
        </button>
      </div>
      <div v-if="periodOpen" id="period-fields" class="date-range">
        <div class="date-range-field">
          <span class="date-range-label">Du</span>
          <DateField v-model="dateFrom" />
        </div>
        <div class="date-range-field">
          <span class="date-range-label">Au</span>
          <DateField v-model="dateTo" />
        </div>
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
              :migraine="m"
              @click="editId = m.id"
              @end="ending = m"
            />
          </ul>
        </section>
      </template>
    </template>

    <MigraineFormModal v-if="editId" :edit-id="editId" @close="editId = null" />
    <EndMigraineSheet v-if="ending" :migraine="ending" @close="ending = null" />
    <MigraineFormModal v-if="addFormOpen" @close="addFormOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { CalendarDays, X } from "lucide-vue-next";
import DuplicatesNotice from "../components/DuplicatesNotice.vue";
import DateField from "../components/DateField.vue";
import MigraineFormModal from "../components/MigraineForm/MigraineFormModal.vue";
import MigraineListItem from "../components/MigraineListItem.vue";
import EndMigraineSheet from "../components/EndMigraineSheet.vue";
import type { Migraine } from "../types/migraine";
import { useMigrainesStore } from "../stores/migraines";
import { formatDateFr, formatMonth } from "../utils/date";
import { plural } from "../utils/text";
import { filterMigraines } from "../utils/migraineFilters";

const migraines = useMigrainesStore();
const editId = ref<string | null>(null);
const addFormOpen = ref(false);
const ending = ref<Migraine | null>(null);
const keyword = ref("");
const dateFrom = ref("");
const dateTo = ref("");
const periodOpen = ref(false);

const hasPeriod = computed(() => !!dateFrom.value || !!dateTo.value);
const periodLabel = computed(() => {
  const from = formatDateFr(dateFrom.value);
  const to = formatDateFr(dateTo.value);
  if (from && to) return `${from} – ${to}`;
  if (from) return `Depuis le ${from}`;
  if (to) return `Jusqu'au ${to}`;
  return "Période";
});

function clearPeriod() {
  dateFrom.value = "";
  dateTo.value = "";
}

const sorted = computed(() =>
  [...migraines.migraines].sort((a, b) =>
    a.date + a.heureDebut < b.date + b.heureDebut ? 1 : -1,
  ),
);

const filtered = computed(() =>
  filterMigraines(sorted.value, {
    keyword: keyword.value,
    dateFrom: dateFrom.value,
    dateTo: dateTo.value,
  }),
);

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
  keyword.value = "";
  clearPeriod();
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
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.filter-input {
  flex: 1;
  min-width: 9rem;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-muted);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
  box-sizing: border-box;
}
.period-toggle,
.period-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-width: 2.75rem;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-muted);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}
.period-toggle.active {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 12%, var(--color-surface));
}
.date-range {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-top: 0.75rem;
}
.date-range-field {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.date-range-label {
  min-width: 1.5rem;
  font-size: 0.85rem;
  color: var(--color-muted);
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
