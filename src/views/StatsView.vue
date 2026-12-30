<template>
  <div class="stats-view">
    <h1 class="sr-only">Statistiques</h1>

    <div v-if="crises.length === 0" class="empty-state">
      <h2>{{ homeIntro.title }}</h2>
      <p>{{ homeIntro.paragraph }}</p>
      <RouterLink :to="{ name: 'crise' }" class="cta-btn">Noter une crise</RouterLink>
    </div>

    <!-- La page reste montée d'un jour à l'autre : la clé la recalcule quand la date change. -->
    <template v-else>
      <PeriodPicker
        v-model="choice"
        v-model:from="from"
        sticky
        name="stats-range"
        label="Période affichée"
        :options="choices"
      />

      <div :key="today" class="stats-grid">
        <MigraineDaysCard
          class="card card--hero"
          :migraines="crises"
          :range="range"
          @detail="openDetail('frequency')"
        />

        <dl class="card key-figures" :class="{ tall: !usesMedication }">
          <div>
            <dt>Dernière crise</dt>
            <dd>{{ formatRelative(lastDate) }}</dd>
          </div>
          <div>
            <dt>Intensité moyenne</dt>
            <dd>{{ averageIntensity(shown) ? `${formatDecimal(averageIntensity(shown))}/10` : "–" }}</dd>
          </div>
          <div>
            <dt>Durée moyenne</dt>
            <dd>{{ avgDuration > 0 ? formatDuration(avgDuration) : "–" }}</dd>
          </div>
        </dl>

        <MedicationMeter
          v-if="usesMedication"
          class="card card--meter"
          :days="medicationDays"
          :overuse="overuse"
          @detail="openDetail('medication')"
        />

        <section v-if="!shown.length" class="card card--wide">
          <h2>Aucune crise sur cette période</h2>
          <p class="hint">
            Choisis une période plus longue pour retrouver tes déclencheurs, tes
            médicaments et tes habitudes.
          </p>
        </section>

        <template v-else>
          <RankBars
            class="card"
            title="Ce qui stoppe tes crises"
            :items="medocItems"
            :note="delayNote"
            detail-label="Voir tous les médicaments"
            empty-text="Indique les médicaments pris pendant une crise pour comparer leur effet ici."
            @detail="openDetail('medoc-efficacy')"
          />
          <RankBars
            class="card"
            title="Déclencheurs les plus notés"
            :items="triggerItems"
            detail-label="Voir tous les déclencheurs"
            empty-text="Note tes déclencheurs en ajoutant une crise : ceux qui reviennent apparaîtront ici."
            @detail="openDetail('triggers')"
          />
          <MomentCard class="card" :migraines="shown" />
        </template>

        <section v-if="treatment" class="card">
          <h2>Traitement de fond</h2>
          <p class="treatment-name">{{ treatment.nom }}</p>
          <dl v-if="treatment.before !== null && treatment.since !== null" class="treatment">
            <div>
              <dt>Avant</dt>
              <dd>{{ formatDecimal(treatment.before) }}</dd>
            </div>
            <div>
              <dt>{{ treatment.end ? "Pendant" : "Depuis" }}</dt>
              <dd>{{ formatDecimal(treatment.since) }}</dd>
            </div>
          </dl>
          <p class="hint">
            {{
              treatment.before !== null && treatment.since !== null
                ? "Jours de migraine par mois : 3 mois avant le début, puis 3 derniers mois de traitement."
                : "Pas encore assez de suivi pour comparer avant et depuis."
            }}
          </p>
          <button type="button" class="link-btn" @click="traitementEfficaciteOpen = true">
            Comparer durée et intensité
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
        </section>

        <section class="card card--calendar" :class="calendarFill">
          <h2>Calendrier</h2>
          <CalendarHeatmap :migraines="crises" fit />
          <button type="button" class="link-btn" @click="openDetail('heatmap')">
            Voir toute l'année
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
        </section>

        <RouterLink :to="{ name: 'bilan' }" class="card card--wide report-link">
          <Stethoscope :size="22" aria-hidden="true" />
          <span>
            <strong>Bilan pour le médecin</strong>
            <span class="hint">L'essentiel de tes migraines, à montrer ou à envoyer en PDF.</span>
          </span>
          <ChevronRight :size="18" aria-hidden="true" />
        </RouterLink>

        <section v-if="shown.length" class="card card--wide">
          <h2>En savoir plus</h2>
          <ul class="more">
            <li v-for="d in details" :key="d.chart">
              <button type="button" @click="openDetail(d.chart)">
                <span class="more-title">{{ d.title }}</span>
                <span class="more-fact">{{ d.fact }}</span>
                <ChevronRight :size="16" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
      </div>

      <p v-if="copies > 0" class="copies">
        {{ plural(copies, "crise") }} en double
        {{ copies > 1 ? "ne sont pas comptées" : "n'est pas comptée" }} ici.
        <RouterLink :to="{ name: 'doublons' }">Choisir les versions à garder</RouterLink>
      </p>
    </template>

    <Footer />

    <ChartDetailSheet
      v-if="activeDetail"
      :chart="activeDetail"
      :migraines="followsRange.has(activeDetail) ? shown : crises"
      :range-label="followsRange.has(activeDetail) ? rangeLabel : undefined"
      :treatments="allTreatments"
      :selected-treatments="selectedTreatments"
      @close="activeDetail = null"
      @update:selected-treatments="selectedTreatments = $event"
    />

    <TraitementEfficaciteSheet
      v-if="traitementEfficaciteOpen"
      :migraines="crises"
      :medocs="medocsFavoris.favoris"
      @close="traitementEfficaciteOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { useNow } from "@vueuse/core";
import { ChevronRight, Stethoscope } from "lucide-vue-next";
import { computed, ref, watch } from "vue";
import CalendarHeatmap from "../components/charts/CalendarHeatmap.vue";
import ChartDetailSheet from "../components/charts/ChartDetailSheet.vue";
import Footer from "../components/Footer.vue";
import PeriodPicker from "../components/PeriodPicker.vue";
import MedicationMeter from "../components/stats/MedicationMeter.vue";
import MigraineDaysCard from "../components/stats/MigraineDaysCard.vue";
import MomentCard from "../components/stats/MomentCard.vue";
import RankBars from "../components/stats/RankBars.vue";
import TraitementEfficaciteSheet from "../components/TraitementEfficaciteSheet.vue";
import { homeIntro } from "../content/home.mjs";
import { useMedocsFavorisStore } from "../stores/medocsFavoris";
import { useMigrainesStore } from "../stores/migraines";
import { getJSON, setJSON } from "../storage/storage";
import { formatDateFr, formatDuration, formatRelative, toISODate } from "../utils/date";
import {
  abortionRateByDelay,
  averageDurationMinutes,
  averageIntensity,
  buildPerTreatmentTimelines,
  durationStats,
  efficacyRanking,
  intensityStats,
  symptomFrequency,
  triggerFrequency,
  zoneDistribution,
  type Zone,
} from "../utils/stats";
import {
  firstDate,
  formatDecimal,
  inWindow,
  defaultFrom,
  rangeWindows,
  withoutCopies,
  type StatsRange,
} from "../utils/statsOverview";
import { overuseSummary } from "../utils/medicationOveruse";
import { countMedicationDays } from "../utils/migraineDays";
import { plural } from "../utils/text";
import { treatmentChanges } from "../utils/treatmentChange";
import { colorForIndex, type TreatmentEntry } from "../utils/treatmentColors";

type ChartType = InstanceType<typeof ChartDetailSheet>["$props"]["chart"];

const MIN_CRISES_FOR_DELAY = 5;

const migraines = useMigrainesStore();
const medocsFavoris = useMedocsFavorisStore();
const activeDetail = ref<ChartType | null>(null);
const traitementEfficaciteOpen = ref(false);

const now = useNow({ interval: 60_000 });
const today = computed(() => toISODate(now.value));

type Choice = Extract<StatsRange, string> | "tout" | "date";
const choices: { value: Choice; label: string }[] = [
  { value: "30j", label: "30 jours" },
  { value: "3m", label: "3 mois" },
  { value: "12m", label: "12 mois" },
  { value: "tout", label: "Tout" },
  { value: "date", label: "Date" },
];
const choice = ref<Choice>("30j");
/** Date de début choisie, gardée sur l'appareil d'une visite à l'autre. */
const FROM_KEY = "statsDepuis";
const from = ref(getJSON<string>(FROM_KEY, "") || defaultFrom(now.value));
watch(from, (date) => setJSON(FROM_KEY, date));

const range = computed<StatsRange>(() => {
  if (choice.value === "tout") return { from: firstDate(crises.value, today.value) };
  if (choice.value === "date") return { from: from.value };
  return choice.value;
});
const rangeLabel = computed(() => {
  if (choice.value === "tout") return "Depuis le début";
  if (choice.value === "date") return `Depuis le ${formatDateFr(from.value)}`;
  return `Sur ${choices.find((c) => c.value === choice.value)!.label}`;
});

/** Détails limités à la période choisie ; les autres sont des évolutions dans le temps. */
const followsRange = new Set<ChartType>([
  "intensity-distribution",
  "medoc-efficacy",
  "duration",
  "triggers",
  "symptoms",
  "zones",
  "time-patterns",
]);

function openDetail(chart: ChartType) {
  activeDetail.value = chart;
}

const crises = computed(() => withoutCopies(migraines.migraines, migraines.duplicates));
const copies = computed(() => migraines.migraines.length - crises.value.length);

function windowFor(r: StatsRange) {
  return rangeWindows(r, new Date(today.value + "T00:00:00")).current;
}
const shown = computed(() => inWindow(crises.value, windowFor(range.value)));

const lastDate = computed(() =>
  crises.value.reduce((max, m) => (m.date > max ? m.date : max), ""),
);
const avgDuration = computed(() => averageDurationMinutes(shown.value));

const usesMedication = computed(() => crises.value.some((m) => m.medocs.length));
// Toujours sur 30 jours : les repères de prises sont mensuels, quelle que soit la période affichée.
const medicationDays = computed(() => countMedicationDays(crises.value, windowFor("30j")));
const overuse = computed(() => overuseSummary(crises.value, windowFor("30j")));

const medocItems = computed(() =>
  efficacyRanking(shown.value)
    .slice(0, 3)
    .map((m) => ({
      label: m.nom,
      pct: m.pctAvortee,
      note: `${plural(m.avortee, "crise")} sur ${m.total}, probables comprises`,
    })),
);

const delayNote = computed(() => {
  const [early, ...later] = abortionRateByDelay(shown.value);
  const late = later.reduce(
    (sum, b) => ({ total: sum.total + b.total, avortee: sum.avortee + b.avortee }),
    { total: 0, avortee: 0 },
  );
  if (early.total < MIN_CRISES_FOR_DELAY || late.total < MIN_CRISES_FOR_DELAY) return undefined;
  const latePct = Math.round((late.avortee / late.total) * 100);
  return `Prise dans les 30 premières minutes : ${early.pct} % de crises stoppées, contre ${latePct} % plus tard.`;
});

const triggerItems = computed(() =>
  triggerFrequency(shown.value)
    .slice(0, 4)
    .map((t) => ({
      label: t.tag,
      pct: Math.round((t.count / shown.value.length) * 100),
      note: `${plural(t.count, "crise")} sur ${shown.value.length}`,
    })),
);

// Le traitement suivi actuellement d'abord, sinon le plus récent.
const treatment = computed(
  () => treatmentChanges(crises.value, medocsFavoris.favoris, new Date(today.value + "T00:00:00"))[0] ?? null,
);

const zoneLabels: Record<Zone, string> = {
  gauche: "Gauche",
  droite: "Droite",
  bilaterale: "Bilatérale",
  nuque: "Nuque",
};

const details = computed<{ chart: ChartType; title: string; fact: string }[]>(() => {
  const intensity = intensityStats(shown.value);
  const longest = durationStats(shown.value).maxMin;
  const symptom = symptomFrequency(shown.value)[0];
  const zone = zoneDistribution(shown.value).reduce((max, z) => (z.count > max.count ? z : max));
  return [
    { chart: "symptoms", title: "Symptômes", fact: symptom ? `surtout ${symptom.tag.toLowerCase()}` : "aucun noté" },
    { chart: "zones", title: "Zones touchées", fact: zone.count ? `surtout ${zoneLabels[zone.zone].toLowerCase()}` : "aucune notée" },
    { chart: "duration", title: "Durée", fact: longest > 0 ? `jusqu'à ${formatDuration(longest)}` : "aucune fin notée" },
    { chart: "intensity-distribution", title: "Niveaux d'intensité", fact: `${plural(intensity.severeCount, "crise")} à 7 ou plus` },
    { chart: "intensity", title: "Évolution de l'intensité", fact: "au fil des mois" },
    { chart: "time-patterns", title: "Heures et jours", fact: "en graphiques" },
  ];
});

/** Le calendrier termine la grille : il s'élargit quand sa rangée serait incomplète. */
const calendarFill = computed(() => {
  const before =
    (shown.value.length ? 3 : 0) + (usesMedication.value ? 1 : 0) + (treatment.value ? 1 : 0);
  return { "fill-two": before % 2 === 0, "fill-three": !treatment.value };
});

const allTreatments = computed<TreatmentEntry[]>(() =>
  buildPerTreatmentTimelines(medocsFavoris.favoris).map((t, i) => ({
    name: t.name,
    color: colorForIndex(i),
    periods: t.periods,
  })),
);
const selectedTreatments = ref<string[]>([]);

watch(
  allTreatments,
  (entries) => {
    selectedTreatments.value = entries.map((e) => e.name);
  },
  { immediate: true },
);
</script>

<style scoped>
.stats-view {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 0.75rem 1rem 1rem;
  box-sizing: border-box;
  gap: 0.75rem;
  overflow-y: auto;
  text-align: left;
  /* Les mises en page suivent la largeur réelle de la page, pas celle de l'écran. */
  container: stats / inline-size;
}
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 1rem;
  max-width: 480px;
  margin: 0 auto;
}
.cta-btn {
  min-height: 2.75rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border: none;
  border-radius: 0.5rem;
  padding: 0.75rem 1.5rem;
  font: inherit;
  cursor: pointer;
}

.stats-grid {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
}
.card {
  min-width: 0;
  background: var(--color-surface);
  border-radius: 0.75rem;
  padding: 1rem;
  box-sizing: border-box;
}
.card--hero {
  padding: 1.25rem 1rem 0.75rem;
}
.card :deep(h2:not(.days-title)) {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.3;
}
.card :deep(.link-btn) {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  align-self: flex-start;
  min-height: 2.75rem;
  margin-bottom: -0.5rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.88rem;
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, var(--color-accent) 60%, transparent);
  text-underline-offset: 0.25em;
  cursor: pointer;
}
.card :deep(.link-btn svg) {
  color: var(--color-accent);
}
.card :deep(.link-btn:hover) {
  text-decoration-color: var(--color-accent);
}
.hint {
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--color-muted);
}
.stats-view :deep(.sr-only) {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.key-figures {
  display: flex;
  margin: 0;
  padding-inline: 0;
}
.key-figures > div {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.25rem;
  padding: 0 0.75rem;
}
.key-figures > div + div {
  border-left: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
}
.key-figures dt {
  font-size: 0.78rem;
  line-height: 1.3;
  color: var(--color-muted);
}
.key-figures dd {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 700;
  line-height: 1.25;
}

.treatment-name {
  font-size: 0.95rem;
  overflow-wrap: anywhere;
}
.treatment {
  display: flex;
  gap: 2rem;
  margin: 0.5rem 0;
}
.treatment dt {
  font-size: 0.8rem;
  color: var(--color-muted);
}
.treatment dd {
  margin: 0;
  font-size: 1.7rem;
  font-weight: 700;
  line-height: 1.2;
}

.more {
  margin: 0 0 -0.5rem;
}
.more li + li {
  border-top: 1px solid color-mix(in srgb, var(--color-muted) 20%, transparent);
}
.more button {
  width: 100%;
  min-height: 2.75rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.92rem;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
}
.more-title {
  flex: 1;
}
.more-fact {
  font-size: 0.8rem;
  color: var(--color-muted);
  text-align: right;
}
.more svg {
  flex-shrink: 0;
  color: var(--color-accent);
}
.more button:hover .more-title {
  text-decoration: underline;
}

.report-link {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  color: var(--color-text);
  text-decoration: none;
}
.report-link > span {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.report-link svg {
  flex-shrink: 0;
  color: var(--color-accent);
}
.report-link:focus-visible {
  outline: 2px solid var(--color-accent);
}

.copies {
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--color-muted);
}
.copies a {
  color: var(--color-text);
}

:is(.cta-btn, .more button, .card :deep(.link-btn)):focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

@container stats (min-width: 620px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-flow: dense;
  }
  .card--hero,
  .card--wide,
  .key-figures,
  .card--calendar.fill-two {
    grid-column: 1 / -1;
  }
  .more {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 2rem;
  }
  .more li:nth-child(2) {
    border-top: none;
  }
}
@container stats (min-width: 900px) {
  .stats-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
  }
  .card {
    padding: 1.25rem;
  }
  .card--hero {
    grid-column: 1 / 3;
    grid-row: 1 / 3;
  }
  .key-figures {
    grid-column: 3;
    flex-direction: column;
    justify-content: center;
    gap: 0.6rem;
  }
  .key-figures > div {
    flex: 0 0 auto;
    flex-direction: row;
    align-items: baseline;
    padding: 0;
  }
  .key-figures > div + div {
    border-left: none;
    border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent);
    padding-top: 0.6rem;
  }
  .key-figures.tall {
    grid-row: 1 / 3;
  }
  .card--meter {
    grid-column: 3;
  }
  .card--calendar,
  .card--calendar.fill-two {
    grid-column: span 2;
  }
  .card--calendar.fill-three {
    grid-column: 1 / -1;
  }
}
</style>
