<template>
  <div class="modal-backdrop" @pointerdown.stop>
    <div ref="sheetRef" class="modal-sheet" role="dialog" aria-modal="true" aria-label="Répertoire">
      <header class="modal-header">
        <div class="modal-title-row">
          <span class="modal-form-title">Modifier le répertoire</span>
        </div>
        <div class="stepper-nav">
          <button
            v-for="(icon, i) in stepIcons"
            :key="i"
            type="button"
            class="stepper-btn"
            :class="{ active: i === stepIndex, past: i !== stepIndex }"
            @click="goToStep(i)"
          >
            <component :is="icon" :size="14" />
            <span v-if="stepCounts[i] > 0" class="stepper-badge">{{
              stepCounts[i] > 99 ? "99+" : stepCounts[i]
            }}</span>
            <span class="stepper-label">{{ stepShortTitles[i] }}</span>
          </button>
        </div>
        <AppModalCloseBtn
          class="modal-close-btn"
          @click="requestClose"
        />
      </header>
      <div class="progress-bar">
        <div
          class="progress-bar-fill"
          :style="{ width: progressPercent + '%' }"
        ></div>
      </div>

      <div class="modal-body" :class="{ transitioning: isTransitioning }">
        <div class="modal-body-inner">
          <Transition
            :name="transitionName"
            @before-enter="isTransitioning = true"
            @after-leave="isTransitioning = false"
          >
            <div :key="stepIndex" class="step-content">
              <!-- Step 0: Médicaments -->
              <div v-if="stepIndex === 0">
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
                    <div
                      v-if="editingMedoc !== null && editingMedoc.id === item.id"
                      class="catalog-edit-form"
                    >
                      <input
                        v-model="editingMedoc.newNom"
                        placeholder="Nom"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <input
                        v-model="editingMedoc.description"
                        placeholder="Description (optionnel)"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <input
                        v-model.number="editingMedoc.posologieParJour"
                        type="number"
                        min="1"
                        max="24"
                        placeholder="Prises/jour (optionnel)"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <input
                        v-model.number="editingMedoc.intervalleHeures"
                        type="number"
                        min="0.5"
                        max="48"
                        step="0.5"
                        placeholder="Intervalle (heures, optionnel)"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <label class="catalog-toggle-label">
                        <input
                          v-model="editingMedoc.isLongTermTreatment"
                          type="checkbox"
                          class="catalog-toggle"
                        />
                        Traitement de fond (préventif)
                      </label>
                      <div class="catalog-edit-actions">
                        <AppButton
                          variant="muted"
                          ghost
                          size="sm"
                          @click="editingMedoc = null"
                        >
                          Annuler
                        </AppButton>
                        <AppButton
                          variant="primary"
                          size="sm"
                          @click="saveMedocEdit"
                        >
                          Enregistrer
                        </AppButton>
                      </div>
                    </div>
                    <template v-else>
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
                          @click="startMedocEdit(item)"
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
                    </template>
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
                    <div
                      v-if="editingMedoc !== null && editingMedoc.id === item.id"
                      class="catalog-edit-form"
                    >
                      <input
                        v-model="editingMedoc.newNom"
                        placeholder="Nom"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <input
                        v-model="editingMedoc.description"
                        placeholder="Description (optionnel)"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <input
                        v-model.number="editingMedoc.posologieParJour"
                        type="number"
                        min="1"
                        max="24"
                        placeholder="Prises/jour (optionnel)"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <input
                        v-model.number="editingMedoc.intervalleHeures"
                        type="number"
                        min="0.5"
                        max="48"
                        step="0.5"
                        placeholder="Intervalle (heures, optionnel)"
                        class="catalog-input"
                        @keyup.enter="saveMedocEdit"
                        @keyup.escape="editingMedoc = null"
                      />
                      <textarea
                        v-model="editingMedoc.expectedEffects"
                        placeholder="Effets attendus (optionnel)"
                        class="catalog-input catalog-textarea"
                        rows="2"
                      />
                      <textarea
                        v-model="editingMedoc.sideEffects"
                        placeholder="Effets secondaires (optionnel)"
                        class="catalog-input catalog-textarea"
                        rows="2"
                      />
                      <label class="catalog-toggle-label">
                        <input
                          v-model="editingMedoc.isLongTermTreatment"
                          type="checkbox"
                          class="catalog-toggle"
                        />
                        Traitement de fond (préventif)
                      </label>

                      <!-- Périodes de traitement -->
                      <div class="periods-section">
                        <div class="periods-header">Périodes de prise</div>
                        <div
                          v-for="period in item.treatmentPeriods ?? []"
                          :key="period.id"
                          class="period-row"
                        >
                          <div
                            v-if="
                              editingPeriod?.medocId === item.id &&
                              editingPeriod.periodId === period.id
                            "
                            class="period-edit-form"
                          >
                            <input
                              v-model="editingPeriod.startDate"
                              type="date"
                              class="catalog-input"
                            />
                            <label class="catalog-toggle-label">
                              <input
                                v-model="editingPeriod.ongoing"
                                type="checkbox"
                                class="catalog-toggle"
                              />
                              En cours
                            </label>
                            <input
                              v-if="!editingPeriod.ongoing"
                              v-model="editingPeriod.endDate"
                              type="date"
                              class="catalog-input"
                            />
                            <div class="catalog-edit-actions">
                              <AppButton
                                variant="muted"
                                ghost
                                size="sm"
                                @click="cancelPeriod"
                              >
                                Annuler
                              </AppButton>
                              <AppButton
                                variant="primary"
                                size="sm"
                                @click="savePeriod"
                              >
                                OK
                              </AppButton>
                            </div>
                          </div>
                          <template v-else>
                            <span
                              class="period-chip"
                              :class="{
                                'period-chip--ongoing': !period.endDate,
                              }"
                            >
                              {{ formatPeriodChip(period) }}
                            </span>
                            <div class="catalog-item-actions">
                              <button
                                type="button"
                                class="icon-action-btn"
                                title="Modifier"
                                @click="openEditPeriod(item.id, period)"
                              >
                                <Pencil :size="13" />
                              </button>
                              <button
                                type="button"
                                class="icon-action-btn icon-action-btn--danger"
                                title="Supprimer"
                                @click="deletePeriod(item.id, period.id)"
                              >
                                <Trash2 :size="13" />
                              </button>
                            </div>
                          </template>
                        </div>

                        <!-- Formulaire ajout période -->
                        <div
                          v-if="
                            editingPeriod?.medocId === item.id &&
                            editingPeriod.periodId === null
                          "
                          class="period-edit-form"
                        >
                          <input
                            v-model="editingPeriod.startDate"
                            type="date"
                            class="catalog-input"
                          />
                          <label class="catalog-toggle-label">
                            <input
                              v-model="editingPeriod.ongoing"
                              type="checkbox"
                              class="catalog-toggle"
                            />
                            En cours
                          </label>
                          <input
                            v-if="!editingPeriod.ongoing"
                            v-model="editingPeriod.endDate"
                            type="date"
                            class="catalog-input"
                          />
                          <div class="catalog-edit-actions">
                            <AppButton
                              variant="muted"
                              ghost
                              size="sm"
                              @click="cancelPeriod"
                            >
                              Annuler
                            </AppButton>
                            <AppButton
                              variant="primary"
                              size="sm"
                              @click="savePeriod"
                            >
                              Ajouter
                            </AppButton>
                          </div>
                        </div>
                        <button
                          v-else
                          type="button"
                          class="btn-add-period"
                          @click="openAddPeriod(item.id)"
                        >
                          <Plus :size="12" /> Ajouter une période
                        </button>
                      </div>

                      <div class="catalog-edit-actions">
                        <AppButton
                          variant="muted"
                          ghost
                          size="sm"
                          @click="
                            editingMedoc = null;
                            editingPeriod = null;
                          "
                        >
                          Annuler
                        </AppButton>
                        <AppButton
                          variant="primary"
                          size="sm"
                          @click="saveMedocEdit"
                        >
                          Enregistrer
                        </AppButton>
                      </div>
                    </div>
                    <template v-else>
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
                            >{{ formatPeriodChip(period) }}</span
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
                          @click="startMedocEdit(item)"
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
                    </template>
                  </li>
                  <li
                    v-if="medocs.longTermMeds.length === 0"
                    class="catalog-empty"
                  >
                    Aucun traitement de fond
                  </li>
                </ul>
              </div>

              <!-- Step 1: Symptômes -->
              <div v-else-if="stepIndex === 1">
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
                        <span
                          v-if="symptomes.isDefault(tag.id)"
                          class="catalog-item-badge"
                          >défaut</span
                        >
                      </div>
                      <div class="catalog-item-actions">
                        <button
                          v-if="!symptomes.isDefault(tag.id)"
                          type="button"
                          class="icon-action-btn"
                          title="Renommer"
                          @click="startSymptomeEdit(tag)"
                        >
                          <Pencil :size="15" />
                        </button>
                        <button
                          v-if="!symptomes.isDefault(tag.id)"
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

              <!-- Step 2: Déclencheurs -->
              <div v-else-if="stepIndex === 2">
                <ul class="catalog-list">
                  <li
                    v-for="tag in declencheurs.tags()"
                    :key="tag.id"
                    class="catalog-item"
                  >
                    <div class="catalog-item-info">
                      <span class="catalog-item-nom">{{ tag.nom }}</span>
                      <span
                        v-if="declencheurs.isDefault(tag.id)"
                        class="catalog-item-badge"
                        >défaut</span
                      >
                    </div>
                    <div class="catalog-item-actions">
                      <button
                        v-if="!declencheurs.isDefault(tag.id)"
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
          </Transition>
        </div>
      </div>

      <!-- Zone d'action fixe, toujours visible -->
      <div class="modal-step-action">
        <template v-if="stepIndex === 0">
          <button
            type="button"
            class="btn-add-step"
            @click="showAddMedoc = true"
          >
            <Plus :size="14" />
            Ajouter un médicament
          </button>
        </template>
        <form
          v-else-if="stepIndex === 1"
          class="step-add-form"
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
          v-else-if="stepIndex === 2"
          class="step-add-form"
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

      <div class="modal-actions">
        <AppButton
          variant="info"
          ghost
          size="lg"
          style="flex:1"
          :style="prevVisible ? {} : { visibility: 'hidden' }"
          @click="goPrev"
        >
          <ArrowLeft :size="16" />
          Préc.
        </AppButton>
        <AppButton
          variant="muted"
          ghost
          size="lg"
          style="flex:1"
          @click="requestClose"
        >
          Fermer
        </AppButton>
        <AppButton
          variant="info"
          size="lg"
          style="flex:1"
          :style="nextVisible ? {} : { visibility: 'hidden' }"
          @click="goNext"
        >
          Suiv.
          <ArrowRight :size="16" />
        </AppButton>
      </div>
    </div>

    <AddMedocModal v-if="showAddMedoc" @close="showAddMedoc = false" />

    <UnsavedChangesDialog
      v-if="showUnsavedDialog"
      title="Modifications non enregistrées"
      message="Vous avez des modifications en cours qui seront perdues."
      stay-label="Continuer l'édition"
      confirm-label="Enregistrer et continuer"
      discard-label="Quitter sans enregistrer"
      @stay="onUnsavedStay"
      @confirm="onUnsavedConfirm"
      @discard="onUnsavedDiscard"
    />
  </div>
</template>

<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Pencil,
  Pill,
  Plus,
  Shield,
  Trash2,
  Zap,
} from "lucide-vue-next";
import AppModalCloseBtn from "./AppModalCloseBtn.vue";
import AppButton from "./AppButton.vue";
import UnsavedChangesDialog from "./UnsavedChangesDialog.vue";
import { computed, ref } from "vue";
import { useDeclencheursStore } from "../stores/declencheurs";
import { useMedocsFavorisStore } from "../stores/medocsFavoris";
import { useSymptomesStore } from "../stores/symptomes";
import { useToastStore } from "../stores/toast";
import type { MedocFavori, TreatmentPeriod, CatalogTag } from "../types/migraine";
import { periodsOverlap } from "../lib/periodMerge";
import { todayISO } from "../utils/date";
import { capitalizeFirstLetter } from "../utils/text";
import AddMedocModal from "./AddMedocModal.vue";
import { useOverlay } from "../composables/useOverlay";

const emit = defineEmits<{ close: [] }>();

const medocs = useMedocsFavorisStore();
const symptomes = useSymptomesStore();
const declencheurs = useDeclencheursStore();
const toastStore = useToastStore();

const stepTitles = ["Médicaments", "Symptômes", "Déclencheurs"];
const stepShortTitles = ["Médocs", "Symptômes", "Déclencheurs"];
const stepIcons = [Pill, Heart, Zap];
const stepIndex = ref(0);

const progressPercent = computed(
  () => ((stepIndex.value + 1) / stepTitles.length) * 100,
);
const transitionName = ref<"slide-next" | "slide-prev">("slide-next");
const stepCounts = computed(() => [
  medocs.favoris.length,
  symptomes.symptomes().length,
  declencheurs.tags().length,
]);
const isTransitioning = ref(false);

const prevVisible = computed(() => stepIndex.value > 0);
const nextVisible = computed(() => stepIndex.value < stepTitles.length - 1);

function goNext() {
  if (stepIndex.value >= stepTitles.length - 1) return;
  guardAction(() => {
    transitionName.value = "slide-next";
    stepIndex.value++;
  });
}
function goPrev() {
  if (stepIndex.value <= 0) return;
  guardAction(() => {
    transitionName.value = "slide-prev";
    stepIndex.value--;
  });
}
function goToStep(i: number) {
  if (i === stepIndex.value) return;
  guardAction(() => {
    transitionName.value = i > stepIndex.value ? "slide-next" : "slide-prev";
    stepIndex.value = i;
  });
}

// ─── Médicaments ──────────────────────────────────────────────────────────

const showAddMedoc = ref(false);

// ─── Édition médicaments ───────────────────────────────────────────────────

const editingMedoc = ref<{
  id: string;
  newNom: string;
  description: string;
  posologieParJour: number | undefined;
  intervalleHeures: number | undefined;
  isLongTermTreatment: boolean;
  sideEffects: string;
  expectedEffects: string;
} | null>(null);

function startMedocEdit(item: MedocFavori) {
  editingMedoc.value = {
    id: item.id,
    newNom: item.nom,
    description: item.description ?? "",
    posologieParJour: item.posologieParJour,
    intervalleHeures: item.intervalleHeures,
    isLongTermTreatment: item.isLongTermTreatment ?? false,
    sideEffects: item.sideEffects ?? "",
    expectedEffects: item.expectedEffects ?? "",
  };
}

function saveMedocEdit() {
  if (!editingMedoc.value) return;
  const {
    id,
    newNom,
    description,
    posologieParJour,
    intervalleHeures,
    isLongTermTreatment,
    sideEffects,
    expectedEffects,
  } = editingMedoc.value;
  const capitalized = capitalizeFirstLetter(newNom.trim());
  if (capitalized) medocs.renameMedoc(id, capitalized);
  medocs.updateDescription(id, description);
  medocs.updatePosologie(
    id,
    posologieParJour && !isNaN(posologieParJour) ? posologieParJour : undefined,
    intervalleHeures && !isNaN(intervalleHeures) ? intervalleHeures : undefined,
  );
  medocs.updateDetails(id, {
    isLongTermTreatment,
    sideEffects: sideEffects || undefined,
    expectedEffects: expectedEffects || undefined,
  });
  editingMedoc.value = null;
  editingPeriod.value = null;
}

// ─── Périodes de traitement ───────────────────────────────────────────────

const editingPeriod = ref<{
  medocId: string;
  periodId: string | null;
  startDate: string;
  endDate: string;
  ongoing: boolean;
} | null>(null);

function openAddPeriod(medocId: string) {
  editingPeriod.value = {
    medocId,
    periodId: null,
    startDate: todayISO(),
    endDate: "",
    ongoing: true,
  };
}

function openEditPeriod(medocId: string, period: TreatmentPeriod) {
  editingPeriod.value = {
    medocId,
    periodId: period.id,
    startDate: period.startDate,
    endDate: period.endDate ?? "",
    ongoing: period.endDate === null,
  };
}

function savePeriod() {
  if (!editingPeriod.value) return;
  const { medocId, periodId, startDate, endDate, ongoing } = editingPeriod.value;
  if (!startDate) return;
  const finalEndDate = ongoing ? null : endDate || null;
  if (finalEndDate && finalEndDate < startDate) {
    toastStore.add({
      type: "danger",
      message: "La date de fin doit être postérieure à la date de début",
    });
    return;
  }
  const period = { startDate, endDate: finalEndDate };

  const medoc = medocs.favoris.find((m) => m.id === medocId);
  const otherPeriods = (medoc?.treatmentPeriods ?? []).filter((p) => p.id !== periodId);
  if (otherPeriods.some((p) => periodsOverlap(p, period))) {
    toastStore.add({
      type: "danger",
      message: "Cette période chevauche une période existante pour ce médicament",
    });
  }

  if (periodId === null) medocs.addPeriod(medocId, period);
  else medocs.updatePeriod(medocId, periodId, period);
  editingPeriod.value = null;
}

function cancelPeriod() {
  editingPeriod.value = null;
}

function formatPeriodChip(period: TreatmentPeriod): string {
  const start = formatShortDate(period.startDate);
  return period.endDate
    ? `${start} → ${formatShortDate(period.endDate)}`
    : `${start} → en cours`;
}

function formatShortDate(iso: string): string {
  const [year, month] = iso.split("-");
  const months = [
    "jan",
    "fév",
    "mar",
    "avr",
    "mai",
    "juin",
    "juil",
    "août",
    "sep",
    "oct",
    "nov",
    "déc",
  ];
  return `${months[parseInt(month) - 1]} ${year}`;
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
    type: "danger",
    message: `Médicament "${snapshot.nom}" supprimé`,
    action: { label: "Annuler", handler: () => medocs.restore({ ...snapshot }) },
  });
}

function deleteSymptome(tag: CatalogTag) {
  symptomes.remove(tag.id);
  toastStore.add({
    type: "danger",
    message: `Symptôme "${tag.nom}" supprimé`,
    action: { label: "Annuler", handler: () => symptomes.restore(tag) },
  });
}

function deleteDeclencheur(tag: CatalogTag) {
  declencheurs.deleteCustom(tag.id);
  toastStore.add({
    type: "danger",
    message: `Déclencheur "${tag.nom}" supprimé`,
    action: { label: "Annuler", handler: () => declencheurs.restore(tag) },
  });
}

function deletePeriod(medocId: string, periodId: string) {
  medocs.removePeriod(medocId, periodId);
  toastStore.add({ type: "danger", message: "Période supprimée" });
}

// ─── Protection contre la perte de saisie ──────────────────────────────────

const hasUnsavedEdit = computed(
  () =>
    !!editingMedoc.value ||
    !!editingPeriod.value ||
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

function requestClose() {
  guardAction(() => emit("close"));
}

const sheetRef = ref<HTMLElement | null>(null);
useOverlay(requestClose, sheetRef);

function saveAllPending() {
  if (editingPeriod.value) savePeriod();
  if (editingMedoc.value) saveMedocEdit();
  if (editingSymptome.value) saveSymptomeEdit();
  if (newSymptomeNom.value.trim()) addSymptome();
  if (newDeclencheurTag.value.trim()) addDeclencheur();
}

function discardAllPending() {
  editingMedoc.value = null;
  editingPeriod.value = null;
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
.modal-backdrop {
  position: fixed;
  top: 3.5rem;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 30;
}
.modal-sheet {
  background: var(--color-surface);
  width: 100%;
  box-sizing: border-box;
  height: calc(100dvh - 3.5rem);
  display: flex;
  flex-direction: column;
  border-radius: 0;
  overflow: hidden;
}
.modal-header {
  display: flex;
  flex-direction: column;
  padding: 0.6rem 1rem 0.4rem;
  gap: 0.3rem;
  position: relative;
}
.modal-title-row {
  display: flex;
  align-items: center;
}
.modal-form-title {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.modal-close-btn {
  position: absolute;
  top: 0.5rem;
  right: 0.75rem;
}
.stepper-nav {
  display: flex;
  gap: 0.25rem;
  padding-right: 2rem;
}
.stepper-btn {
  flex: 1;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.3rem 0.5rem;
  border-radius: 0.4rem;
  border: 1px solid transparent;
  background: none;
  cursor: pointer;
  color: var(--color-muted);
  min-width: 3rem;
  position: relative;
}
.stepper-badge {
  position: absolute;
  top: 0.15rem;
  right: 0.15rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 0.5rem;
  font-weight: 700;
  border-radius: 9999px;
  min-width: 0.85rem;
  height: 0.85rem;
  padding: 0 0.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  pointer-events: none;
}
.stepper-btn.past {
  color: var(--color-text);
}
.stepper-btn.active {
  color: var(--color-accent);
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 10%, transparent);
}
.stepper-label {
  font-size: 0.75rem;
  white-space: nowrap;
}
.progress-bar {
  height: 0.25rem;
  background: var(--color-bg);
  margin: 0 1.5rem;
  border-radius: 0.25rem;
  overflow: hidden;
}
.progress-bar-fill {
  height: 100%;
  background: var(--color-accent);
  transition: width 0.2s ease;
}
.modal-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
}
.modal-body.transitioning {
  overflow: hidden;
}
.modal-body-inner {
  margin: auto;
  width: 100%;
  padding: 1.25rem 1.5rem;
  box-sizing: border-box;
  flex-shrink: 0;
  position: relative;
  text-align: left;
}
.step-content {
  min-height: 100%;
}
.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition:
    transform 0.22s ease,
    opacity 0.22s ease;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  padding: 1.25rem 1.5rem;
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
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  background: var(--color-bg);
  min-height: 2.5rem;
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
.catalog-item-nom-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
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
.catalog-item-badge {
  font-size: 0.6rem;
  color: var(--color-muted);
  border: 1px solid var(--color-muted);
  border-radius: 0.25rem;
  padding: 0 0.3rem;
  flex-shrink: 0;
}
.badge--fond {
  color: var(--color-info, #0ea5e9);
  border-color: var(--color-info, #0ea5e9);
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

/* ─── Section périodes (dans l'édition) ─────────────────────────────────── */
.periods-section {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.5rem 0.6rem;
  background: color-mix(in srgb, var(--color-info, #0ea5e9) 6%, transparent);
  border-radius: 0.4rem;
  border: 1px solid
    color-mix(in srgb, var(--color-info, #0ea5e9) 25%, transparent);
}
.periods-header {
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--color-info, #0ea5e9);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.period-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.period-edit-form {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  width: 100%;
}
.btn-add-period {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  color: var(--color-info, #0ea5e9);
  background: none;
  border: 1px dashed
    color-mix(in srgb, var(--color-info, #0ea5e9) 40%, transparent);
  border-radius: 0.4rem;
  padding: 0.25rem 0.6rem;
  cursor: pointer;
  align-self: flex-start;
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
.catalog-textarea {
  resize: vertical;
  min-height: 3.5rem;
}
.catalog-toggle-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  color: var(--color-text);
  cursor: pointer;
}
.catalog-toggle-label--inline {
  flex-shrink: 0;
  white-space: nowrap;
}
.catalog-toggle {
  width: 1rem;
  height: 1rem;
  cursor: pointer;
  accent-color: var(--color-accent);
}

/* ─── Zone d'action fixe ────────────────────────────────────────────────── */
.modal-step-action {
  flex-shrink: 0;
  padding: 0.65rem 1rem;
  border-top: 1px solid var(--color-bg);
}
.btn-add-step {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.6rem 1rem;
  background: var(--color-accent);
  color: white;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.9rem;
  font-family: inherit;
  cursor: pointer;
}
.step-add-form {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

/* ─── Pied de modale ────────────────────────────────────────────────────── */
.modal-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--color-bg);
  flex-shrink: 0;
}
@media (min-width: 1024px) {
  .modal-backdrop {
    top: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem;
  }
  .modal-sheet {
    width: 480px;
    height: calc(100dvh - 4rem);
    border-radius: 1rem;
  }
}
</style>
