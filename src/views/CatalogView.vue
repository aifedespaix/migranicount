<template>
  <div class="catalog-view">
    <h1>Catalogue</h1>
    <p class="catalog-intro">Tes médicaments, symptômes et déclencheurs, proposés à chaque saisie.</p>

    <div class="catalog-tabs" role="tablist" aria-label="Rubriques du catalogue">
      <button
        v-for="(tab, i) in tabs"
        :key="tab.label"
        type="button"
        role="tab"
        class="catalog-tab"
        :aria-selected="i === tabIndex"
        @click="goToTab(i)"
      >
        <component :is="tab.icon" :size="18" aria-hidden="true" />
        <span>{{ tab.label }}</span>
        <span class="catalog-tab-count">{{ counts[i] }}</span>
      </button>
    </div>

    <div class="catalog-add">
      <template v-if="tabIndex === 0">
        <button
          type="button"
          class="catalog-add-btn"
          @click="showAddMedoc = true"
        >
          <Plus :size="14" />
          Ajouter un médicament
        </button>
      </template>
      <form
        v-else-if="tabIndex === 1"
        class="catalog-add-form"
        @submit.prevent="addSymptome"
      >
        <input
          v-model="newSymptomeNom"
          placeholder="Ajouter un symptôme…"
          class="catalog-input"
        />
        <AppButton type="submit" variant="primary" size="sm">
          <Plus :size="14" />
          Ajouter
        </AppButton>
      </form>
      <form
        v-else-if="tabIndex === 2"
        class="catalog-add-form"
        @submit.prevent="addDeclencheur"
      >
        <input
          v-model="newDeclencheurTag"
          placeholder="Ajouter un déclencheur…"
          class="catalog-input"
        />
        <AppButton type="submit" variant="primary" size="sm">
          <Plus :size="14" />
          Ajouter
        </AppButton>
      </form>
    </div>
    <DuplicatesNotice v-if="duplicateCount" :count="duplicateCount" class="catalog-duplicates" @open="openMerge">
      {{ plural(duplicateCount, "doublon possible", "doublons possibles") }} dans cette rubrique.
    </DuplicatesNotice>
    <button v-else type="button" class="catalog-merge-btn" @click="openMerge">
      <Merge :size="15" aria-hidden="true" />
      Fusionner deux éléments
    </button>
    <button v-if="tabIndex === 0 && medocs.incomplete.length" type="button" class="catalog-merge-btn catalog-fill-btn" @click="fillMedocs">
      <BookOpenCheck :size="15" aria-hidden="true" />
      Compléter {{ plural(medocs.incomplete.length, "fiche") }} avec les infos officielles
    </button>
    <p v-if="tabIndex > 0" class="catalog-legend">
      <Lock :size="12" aria-hidden="true" /> fourni par l'appli, non modifiable
    </p>
    <div class="catalog-panel" role="tabpanel">
      <!-- Médicaments -->
      <div v-if="tabIndex === 0">
        <!-- Section : Médicaments de crise -->
        <div class="catalog-section-label">
          <Zap :size="11" />
          Médicaments de crise
          <span class="catalog-section-count">{{
            medocs.crisisMeds.length
          }}</span>
        </div>
        <ul class="catalog-list">
          <li
            v-for="item in medocs.crisisMeds"
            :key="item.id"
            class="catalog-item"
          >
            <div class="catalog-item-info">
              <span class="catalog-item-nom">{{ item.nom }}</span>
              <span
                v-if="item.description"
                class="catalog-item-desc"
                >{{ item.description }}</span
              >
              <span
                v-if="item.posologieParJour || item.intervalleHeures"
                class="catalog-item-desc"
                >{{
                  [
                    item.posologieParJour
                      ? `${item.posologieParJour}× /jour`
                      : null,
                    item.intervalleHeures
                      ? `≥${item.intervalleHeures}h entre prises`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                }}</span
              >
            </div>
            <div class="catalog-item-actions">
              <button
                type="button"
                class="icon-action-btn"
                title="Modifier"
                @click="editMedoc(item)"
              >
                <Pencil :size="15" />
              </button>
              <button
                type="button"
                class="icon-action-btn icon-action-btn--danger"
                title="Supprimer"
                @click="deleteMedoc(item.id)"
              >
                <Trash2 :size="15" />
              </button>
            </div>
          </li>
          <li
            v-if="medocs.crisisMeds.length === 0"
            class="catalog-empty"
          >
            Aucun médicament de crise
          </li>
        </ul>
        <!-- Section : Traitements de fond -->
        <div class="catalog-section-label catalog-section-label--fond">
          <Shield :size="11" />
          Traitements de fond
          <span class="catalog-section-count">{{
            medocs.longTermMeds.length
          }}</span>
        </div>
        <ul class="catalog-list">
          <li
            v-for="item in medocs.longTermMeds"
            :key="item.id"
            class="catalog-item catalog-item--fond"
          >
            <div class="catalog-item-info">
              <span class="catalog-item-nom">{{ item.nom }}</span>
              <span
                v-if="item.description"
                class="catalog-item-desc"
                >{{ item.description }}</span
              >
              <div
                v-if="item.treatmentPeriods?.length"
                class="catalog-period-chips"
              >
                <span
                  v-for="period in item.treatmentPeriods"
                  :key="period.id"
                  class="period-chip"
                  :class="{ 'period-chip--ongoing': !period.endDate }"
                  >{{ formatPeriod(period) }}</span
                >
              </div>
              <span
                v-else
                class="catalog-item-desc catalog-item-desc--muted"
                >Aucune période définie</span
              >
            </div>
            <div class="catalog-item-actions">
              <button
                type="button"
                class="icon-action-btn"
                title="Modifier"
                @click="editMedoc(item)"
              >
                <Pencil :size="15" />
              </button>
              <button
                type="button"
                class="icon-action-btn icon-action-btn--danger"
                title="Supprimer"
                @click="deleteMedoc(item.id)"
              >
                <Trash2 :size="15" />
              </button>
            </div>
          </li>
          <li
            v-if="medocs.longTermMeds.length === 0"
            class="catalog-empty"
          >
            Aucun traitement de fond
          </li>
        </ul>
      </div>
      <!-- Symptômes -->
      <div v-else-if="tabIndex === 1">
        <ul class="catalog-list">
          <li
            v-for="tag in symptomes.symptomes()"
            :key="tag.id"
            class="catalog-item"
          >
            <div
              v-if="editingSymptome !== null && editingSymptome.id === tag.id"
              class="catalog-edit-form"
            >
              <input
                v-model="editingSymptome.newNom"
                placeholder="Nouveau nom"
                class="catalog-input"
                @keyup.enter="saveSymptomeEdit"
                @keyup.escape="editingSymptome = null"
              />
              <div class="catalog-edit-actions">
                <AppButton
                  variant="muted"
                  ghost
                  size="sm"
                  @click="editingSymptome = null"
                >
                  Annuler
                </AppButton>
                <AppButton
                  variant="primary"
                  size="sm"
                  @click="saveSymptomeEdit"
                >
                  Enregistrer
                </AppButton>
              </div>
            </div>
            <template v-else>
              <div class="catalog-item-info">
                <span class="catalog-item-nom">{{ tag.nom }}</span>
                
              </div>
              <DefaultMark v-if="symptomes.isDefault(tag.id)" class="catalog-item-lock" />
              <div v-else class="catalog-item-actions">
                <button
                  type="button"
                  class="icon-action-btn"
                  title="Renommer"
                  @click="startSymptomeEdit(tag)"
                >
                  <Pencil :size="15" />
                </button>
                <button
                  type="button"
                  class="icon-action-btn icon-action-btn--danger"
                  title="Supprimer"
                  @click="deleteSymptome(tag)"
                >
                  <Trash2 :size="15" />
                </button>
              </div>
            </template>
          </li>
        </ul>
      </div>
      <!-- Déclencheurs -->
      <div v-else-if="tabIndex === 2">
        <ul class="catalog-list">
          <li
            v-for="tag in declencheurs.tags()"
            :key="tag.id"
            class="catalog-item"
          >
            <div class="catalog-item-info">
              <span class="catalog-item-nom">{{ tag.nom }}</span>
              
            </div>
            <DefaultMark v-if="declencheurs.isDefault(tag.id)" class="catalog-item-lock" />
            <div v-else class="catalog-item-actions">
              <button
                type="button"
                class="icon-action-btn icon-action-btn--danger"
                title="Supprimer"
                @click="deleteDeclencheur(tag)"
              >
                <Trash2 :size="15" />
              </button>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <MedocSheet v-if="showAddMedoc" @close="showAddMedoc = false" />

    <UnsavedChangesDialog
      v-if="showUnsavedDialog"
      title="Modifications non enregistrées"
      message="Tu as des modifications en cours qui seront perdues."
      stay-label="Continuer l'édition"
      confirm-label="Enregistrer et continuer"
      discard-label="Continuer sans enregistrer"
      @stay="onUnsavedStay"
      @confirm="onUnsavedConfirm"
      @discard="onUnsavedDiscard"
    />
  </div>
</template>

<script setup lang="ts">
import {
  BookOpenCheck,
  Heart,
  Lock,
  Merge,
  Pencil,
  Pill,
  Plus,
  Shield,
  Trash2,
  Zap,
} from "lucide-vue-next";
import AppButton from "../components/AppButton.vue";
import DefaultMark from "../components/DefaultMark.vue";
import DuplicatesNotice from "../components/DuplicatesNotice.vue";
import UnsavedChangesDialog from "../components/UnsavedChangesDialog.vue";
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useCatalogMergeStore } from "../stores/catalogMerge";
import { CATALOG_TYPES } from "../lib/catalogMerges";
import { useDeclencheursStore } from "../stores/declencheurs";
import { useMedocsFavorisStore } from "../stores/medocsFavoris";
import { useSymptomesStore } from "../stores/symptomes";
import { useToastStore } from "../stores/toast";
import type { MedocFavori, CatalogTag } from "../types/migraine";
import { formatPeriod } from "../utils/period";
import { capitalizeFirstLetter, plural } from "../utils/text";
import MedocSheet from "../components/MedocSheet.vue";

const medocs = useMedocsFavorisStore();
const symptomes = useSymptomesStore();
const declencheurs = useDeclencheursStore();
const toastStore = useToastStore();

const tabs = [
  { label: "Médicaments", icon: Pill },
  { label: "Symptômes", icon: Heart },
  { label: "Déclencheurs", icon: Zap },
];
const tabIndex = ref(0);
const counts = computed(() => [
  medocs.favoris.length,
  symptomes.symptomes().length,
  declencheurs.tags().length,
]);

// La page reste montée quand on change d'onglet du menu : une saisie en cours y attend. Seul le
// changement de rubrique la ferait disparaître.
function goToTab(i: number) {
  if (i === tabIndex.value) return;
  guardAction(() => {
    tabIndex.value = i;
  });
}

// ─── Doublons ─────────────────────────────────────────────────────────────

const router = useRouter();
const mergeStore = useCatalogMergeStore();
// Même ordre que les rubriques ci-dessus.
const catalogType = computed(() => CATALOG_TYPES[tabIndex.value]);
const duplicateCount = computed(() => mergeStore.groups[catalogType.value].length);

function openMerge() {
  guardAction(() => void router.push({ name: "fusion", query: { type: catalogType.value } }));
}

// ─── Médicaments ──────────────────────────────────────────────────────────

const showAddMedoc = ref(false);
function editMedoc(medoc: MedocFavori) {
  void router.push({ name: "medicament", query: { id: medoc.id } });
}
function fillMedocs() {
  const count = medocs.incomplete.length;
  const undo = medocs.fillMissing();
  toastStore.add({
    type: "success",
    message: `${plural(count, "fiche complétée", "fiches complétées")}, tes textes n'ont pas changé`,
    action: { label: "Annuler", handler: undo },
  });
}

// ─── Symptômes ────────────────────────────────────────────────────────────

const newSymptomeNom = ref("");
const editingSymptome = ref<{ id: string; newNom: string } | null>(null);

function addSymptome() {
  if (!newSymptomeNom.value.trim()) return;
  symptomes.add(capitalizeFirstLetter(newSymptomeNom.value.trim()));
  newSymptomeNom.value = "";
}
function startSymptomeEdit(tag: CatalogTag) {
  editingSymptome.value = { id: tag.id, newNom: tag.nom };
}
function saveSymptomeEdit() {
  if (!editingSymptome.value) return;
  const { id, newNom } = editingSymptome.value;
  const capitalized = capitalizeFirstLetter(newNom.trim());
  if (capitalized) symptomes.rename(id, capitalized);
  editingSymptome.value = null;
}

// ─── Déclencheurs ─────────────────────────────────────────────────────────

const newDeclencheurTag = ref("");
function addDeclencheur() {
  if (!newDeclencheurTag.value.trim()) return;
  declencheurs.register(capitalizeFirstLetter(newDeclencheurTag.value.trim()));
  newDeclencheurTag.value = "";
}

// ─── Suppression ──────────────────────────────────────────────────────────

function deleteMedoc(id: string) {
  const snapshot = medocs.favoris.find((m) => m.id === id);
  if (!snapshot) return;
  medocs.deleteMedoc(id);
  toastStore.add({
    type: "removed",
    message: `Médicament « ${snapshot.nom} » supprimé`,
    action: { label: "Annuler", handler: () => medocs.restore({ ...snapshot }) },
  });
}

function deleteSymptome(tag: CatalogTag) {
  symptomes.remove(tag.id);
  toastStore.add({
    type: "removed",
    message: `Symptôme « ${tag.nom} » supprimé`,
    action: { label: "Annuler", handler: () => symptomes.restore(tag) },
  });
}

function deleteDeclencheur(tag: CatalogTag) {
  declencheurs.deleteCustom(tag.id);
  toastStore.add({
    type: "removed",
    message: `Déclencheur « ${tag.nom} » supprimé`,
    action: { label: "Annuler", handler: () => declencheurs.restore(tag) },
  });
}

// ─── Protection contre la perte de saisie ──────────────────────────────────

const hasUnsavedEdit = computed(
  () =>
    !!editingSymptome.value ||
    !!newSymptomeNom.value.trim() ||
    !!newDeclencheurTag.value.trim(),
);

const showUnsavedDialog = ref(false);
const pendingAction = ref<(() => void) | null>(null);

function guardAction(action: () => void) {
  if (hasUnsavedEdit.value) {
    pendingAction.value = action;
    showUnsavedDialog.value = true;
  } else {
    action();
  }
}

function saveAllPending() {
  if (editingSymptome.value) saveSymptomeEdit();
  if (newSymptomeNom.value.trim()) addSymptome();
  if (newDeclencheurTag.value.trim()) addDeclencheur();
}

function discardAllPending() {
  editingSymptome.value = null;
  newSymptomeNom.value = "";
  newDeclencheurTag.value = "";
}

function onUnsavedStay() {
  showUnsavedDialog.value = false;
  pendingAction.value = null;
}

function onUnsavedDiscard() {
  discardAllPending();
  showUnsavedDialog.value = false;
  pendingAction.value?.();
  pendingAction.value = null;
}

function onUnsavedConfirm() {
  saveAllPending();
  showUnsavedDialog.value = false;
  pendingAction.value?.();
  pendingAction.value = null;
}
</script>

<style scoped>
.catalog-view {
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  text-align: left;
}
h1 {
  margin: 0 0 0.25rem;
  font-size: 1.5rem;
  letter-spacing: normal;
}
.catalog-intro {
  margin: 0 0 1rem;
  font-size: 0.88rem;
  line-height: 1.4;
  color: var(--color-muted);
}

/* ─── Rubriques et ajout ────────────────────────────────────────────────── */
.catalog-tabs {
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
.catalog-tab {
  flex: 1;
  min-width: 0;
  min-height: 2.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.35rem 0.4rem;
  border: none;
  border-radius: 0.55rem;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: 0.88rem;
  cursor: pointer;
}
.catalog-tab[aria-selected="true"] {
  background: var(--color-surface);
  color: var(--color-text);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}
.catalog-tab[aria-selected="true"] svg {
  color: var(--color-accent);
}
.catalog-tab-count {
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--color-muted);
}
@media (max-width: 479px) {
  .catalog-tab { font-size: 0.8rem; }
  .catalog-tab svg { display: none; }
}
.catalog-add {
  margin: 0.75rem 0;
}
.catalog-add-btn {
  width: 100%;
  min-height: 2.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.6rem 1rem;
  background: color-mix(in srgb, var(--color-accent) 12%, var(--color-surface));
  color: var(--color-text);
  border: 1px solid var(--color-accent);
  border-radius: 0.5rem;
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}
.catalog-add-form {
  display: flex;
  gap: 0.5rem;
  align-items: stretch;
}
.catalog-add-form .catalog-input {
  min-width: 0;
  min-height: 2.75rem;
  box-sizing: border-box;
}

/* ─── Sections ─────────────────────────────────────────────────────────── */
.catalog-section-label {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--color-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.75rem 0 0.3rem;
  margin-top: 0.25rem;
}
.catalog-section-label--fond {
  color: var(--color-info, #0ea5e9);
}
.catalog-section-count {
  margin-left: auto;
  font-size: 0.62rem;
  background: var(--color-bg);
  border-radius: 0.75rem;
  padding: 0.1rem 0.45rem;
}
.catalog-empty {
  font-size: 0.8rem;
  color: var(--color-muted);
  padding: 0.5rem 0.75rem;
  font-style: italic;
  list-style: none;
}

/* ─── Listes ────────────────────────────────────────────────────────────── */
.catalog-list {
  list-style: none;
  padding: 0;
  margin: 0 0 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.catalog-item {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.35rem 0.35rem 0.35rem 0.75rem;
  border-radius: 0.5rem;
  background: var(--color-surface);
  min-height: 2.75rem;
  align-items: center;
}
.catalog-item--fond {
  border-left: 2px solid var(--color-info, #0ea5e9);
}
.catalog-item-info {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  flex: 1;
  min-width: 0;
}
.catalog-item-nom {
  font-size: 0.9rem;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.catalog-item-desc {
  font-size: 0.75rem;
  color: var(--color-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.catalog-item-desc--muted {
  font-style: italic;
}
.catalog-item-lock {
  align-self: flex-start;
  padding: 0.35rem;
}
.catalog-duplicates {
  margin-bottom: 0.75rem;
}
.catalog-merge-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}
.catalog-fill-btn {
  display: flex;
  color: var(--color-accent);
}
.catalog-legend {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  margin: 0 0 0.5rem;
  color: var(--color-muted);
  font-size: 0.78rem;
}
.catalog-item-actions {
  display: flex;
  gap: 0.25rem;
  flex-shrink: 0;
}
.icon-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.4rem;
  border: none;
  background: none;
  color: var(--color-muted);
  cursor: pointer;
}
.icon-action-btn:hover {
  background: color-mix(in srgb, var(--color-muted) 15%, transparent);
}
.icon-action-btn--danger {
  color: var(--color-danger);
}
.icon-action-btn--danger:hover {
  background: color-mix(in srgb, var(--color-danger) 12%, transparent);
}

/* ─── Chips de période ──────────────────────────────────────────────────── */
.catalog-period-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.2rem;
}
.period-chip {
  font-size: 0.65rem;
  padding: 0.1rem 0.45rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
  color: var(--color-muted);
  white-space: nowrap;
}
.period-chip--ongoing {
  background: color-mix(in srgb, var(--color-info, #0ea5e9) 15%, transparent);
  color: var(--color-info, #0ea5e9);
}

/* ─── Formulaires ───────────────────────────────────────────────────────── */
.catalog-edit-form {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  flex: 1;
}
.catalog-edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
.catalog-input {
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-muted);
  background: var(--color-surface);
  color: var(--color-text);
  flex: 1;
  font-size: 0.9rem;
  font-family: inherit;
}
@media (min-width: 768px) {
  .catalog-add-btn {
    width: auto;
    padding-inline: 1.5rem;
  }
  .catalog-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}
</style>
