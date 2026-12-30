<template>
  <div class="report">
    <div class="report-head">
      <p v-if="name" class="report-name">{{ name }}</p>
      <p class="muted">{{ periodText(report) }}</p>
      <p class="muted">{{ countsText(report) }}<template v-if="report.startsLate">, début du suivi pendant la période</template></p>
    </div>

    <dl v-if="s.essentiel" class="figures">
      <div v-for="f in figures(report)" :key="f.label">
        <dt>{{ f.label }}</dt>
        <dd>{{ f.value }}</dd>
        <dd v-if="f.detail" class="figure-detail">{{ f.detail }}</dd>
      </div>
    </dl>

    <section v-if="questions.length" class="card">
      <h2>Mes questions</h2>
      <p v-for="(q, i) in questions" :key="i" class="question">{{ q }}</p>
    </section>

    <section v-if="s.essentiel && report.chart.length > 1" class="card">
      <h2>Jours de migraine par mois</h2>
      <ol class="bars">
        <li v-for="m in report.chart" :key="m.key" :aria-label="`${m.long} : ${formatDecimal(m.value)}${m.partial ? ', mois incomplet' : ''}`">
          <strong>{{ barValue(m, report.chart) }}</strong>
          <span class="bar" :class="{ before: !m.inPeriod }" :style="{ height: `${(m.value / chartMax) * 5.5}rem` }" />
          <span class="bar-label">{{ m.short }}</span>
        </li>
      </ol>
      <p v-if="report.chartNote" class="note">{{ report.chartNote }}</p>
    </section>

    <section v-if="s.traitement" class="card">
      <h2>Traitement de fond</h2>
      <p v-if="!report.treatments.length" class="muted">Aucun traitement de fond noté sur la période.</p>
      <div v-for="t in report.treatments.slice(0, 3).map(treatmentText)" :key="t.title" class="treatment">
        <strong>{{ t.title }}</strong>
        <p>{{ t.text }}</p>
      </div>
    </section>

    <section v-if="s.medicaments" class="card">
      <h2>Médicaments de crise</h2>
      <p v-if="!report.meds.length" class="muted">Aucune prise notée pendant une crise sur la période.</p>
      <template v-else>
        <table>
          <caption>Jours de prise par mois</caption>
          <thead>
            <tr>
              <th scope="col"><span class="sr-only">Médicament</span></th>
              <th v-for="m in report.tableMonths" :key="m.key" scope="col">{{ m.short }}</th>
              <th scope="col">Repère</th>
            </tr>
          </thead>
          <tbody v-for="med in report.meds" :key="med.nom">
            <tr>
              <th scope="row">{{ med.nom }}<span class="note">{{ med.kind }}</span></th>
              <td v-for="(d, i) in med.days" :key="i" :class="{ reached: med.limit !== null && d >= med.limit }">{{ d }} j</td>
              <td>{{ med.limit === null ? '–' : `${med.limit} j` }}</td>
            </tr>
            <tr class="relief"><td :colspan="report.tableMonths.length + 2">Soulagement : {{ reliefText(med.relief) }}</td></tr>
          </tbody>
        </table>
        <p v-if="report.otherMeds" class="note">Et {{ report.otherMeds }} autre{{ report.otherMeds > 1 ? 's' : '' }}, moins souvent.</p>
        <p class="note">{{ LIMIT_NOTE }}</p>
      </template>
    </section>

    <section v-if="s.calendrier" class="card">
      <h2>Calendrier</h2>
      <div class="months">
        <div v-for="c in calendarRecentFirst" :key="c.month.key">
          <h3>{{ c.month.long }} <span class="muted">{{ plural(c.month.migraineDays, 'jour') }}</span></h3>
          <div class="grid">
            <span v-for="(d, i) in 'LMMJVSD'" :key="i" class="weekday" aria-hidden="true">{{ d }}</span>
            <span
              v-for="(d, i) in c.days"
              :key="d.day"
              class="day"
              :class="[`l${d.level}`, { outside: d.outside }]"
              :style="i === 0 ? { gridColumnStart: c.offset + 1 } : undefined"
              :aria-label="d.level ? `${d.day} ${c.month.long} : ${levelNames[d.level]}${d.meds.length ? `, ${d.meds.map(medName).join(', ')}` : ''}` : undefined"
              :aria-hidden="d.level ? undefined : 'true'"
              :role="d.level ? 'img' : undefined"
            >
              {{ d.day }}<b v-if="d.meds.length">{{ d.meds.join('') }}</b>
            </span>
          </div>
        </div>
      </div>
      <p class="note legend">
        <span><i class="l1" />1 à 3</span><span><i class="l2" />4 à 6</span><span><i class="l3" />7 à 10</span>
        <span v-if="hasUnrated"><i class="l4" />non notée</span>
      </p>
      <p v-if="report.letters.length" class="note">
        <span v-for="l in report.letters" :key="l.letter" class="letter"><b>{{ l.letter }}</b> {{ l.nom }}</span>
      </p>
    </section>

    <section v-if="s.symptomes && (report.symptoms.length || report.zones.length)" class="card">
      <h2>Symptômes et zone</h2>
      <p v-if="report.symptoms.length">Symptômes : {{ countList(report.symptoms, report.crises) }}.</p>
      <p v-if="report.zones.length">Zone : {{ countList(report.zones, report.crises) }}.</p>
    </section>

    <section v-if="s.declencheurs && report.triggers.length" class="card">
      <h2>Déclencheurs notés</h2>
      <p>{{ capitalizeFirstLetter(countList(report.triggers, report.crises)) }}.</p>
    </section>

    <section v-if="s.notes && report.notes.length" class="card">
      <h2>Mes notes</h2>
      <p v-for="(n, i) in report.notes" :key="i" class="question"><strong>{{ shortDate(n.date) }}</strong> {{ n.text }}</p>
    </section>

    <section v-if="report.limits.length" class="card">
      <h2>À savoir en lisant ce bilan</h2>
      <p class="muted">{{ report.limits.join(' ') }}</p>
    </section>
    <p class="note">Noté au fil des crises dans Migracount. Ce bilan ne pose pas de diagnostic.</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  barValue, countList, countsText, figures, LIMIT_NOTE, periodText, reliefText, shortDate, treatmentText, type Report,
} from '../utils/report'
import type { ReportOptions } from '../utils/reportOptions'
import { formatDecimal } from '../utils/statsOverview'
import { capitalizeFirstLetter, plural } from '../utils/text'

const props = defineProps<{ report: Report; options: ReportOptions }>()

const s = computed(() => props.options.sections)
const name = computed(() => (props.options.showName ? props.options.name.trim() : ''))
const questions = computed(() => props.options.questions.split('\n').filter((l) => l.trim()))
const chartMax = computed(() => Math.max(1, ...props.report.chart.map((m) => m.value)))
const calendarRecentFirst = computed(() => [...props.report.calendar].reverse())
const hasUnrated = computed(() => props.report.calendar.some((c) => c.days.some((d) => d.level === 4)))

const levelNames = ['', 'intensité 1 à 3', 'intensité 4 à 6', 'intensité 7 à 10', 'intensité non notée']
const medName = (letter: string) => props.report.letters.find((l) => l.letter === letter)?.nom ?? letter
</script>

<style scoped>
.report {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  font-size: 0.95rem;
  line-height: 1.45;
}
.report p { margin: 0; }
.report-name { font-weight: 700; font-size: 1.05rem; }
.muted { color: var(--color-muted); }
.note { font-size: 0.78rem; color: var(--color-muted); }
.card {
  padding: 0.9rem 1rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
}
h2 { margin: 0 0 0.6rem; font-size: 1rem; font-weight: 600; }
h3 { margin: 0 0 0.35rem; font-size: 0.88rem; font-weight: 600; }
h3 .muted { font-weight: 400; }
.question { white-space: pre-line; overflow-wrap: anywhere; }
.question + .question { margin-top: 0.35rem; }

.figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: 0.6rem;
  margin: 0;
}
.figures > div {
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-end;
  padding: 0.75rem 0.85rem;
  border-radius: 0.75rem;
  background: var(--color-bg);
}
.figures dt { order: 1; font-size: 0.85rem; line-height: 1.3; }
.figures dd { order: 2; margin: 0; font-size: 1.6rem; font-weight: 700; line-height: 1.2; }
.figures .figure-detail { order: 0; margin-top: 0.2rem; font-size: 0.76rem; font-weight: 400; color: var(--color-muted); }

.bars { display: flex; align-items: flex-end; gap: 0.25rem; }
.bars li { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 0.2rem; font-size: 0.85rem; }
.bar { width: min(1.6rem, 70%); border-radius: 0.25rem 0.25rem 0 0; background: var(--color-accent); }
.bar.before { background: color-mix(in srgb, var(--color-muted) 45%, transparent); }
.bar-label { font-size: 0.72rem; color: var(--color-muted); }

.treatment + .treatment { margin-top: 0.6rem; }

table { width: 100%; border-collapse: collapse; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
caption { text-align: left; font-size: 0.82rem; color: var(--color-muted); }
th, td { padding: 0.45rem 0.35rem 0 0; text-align: left; vertical-align: top; font-weight: 400; white-space: nowrap; }
thead th { font-size: 0.78rem; color: var(--color-muted); }
tbody th { white-space: normal; overflow-wrap: anywhere; }
tbody th .note { display: block; }
tbody { border-top: 1px solid color-mix(in srgb, var(--color-muted) 25%, transparent); }
.reached { font-weight: 700; }
.relief td { padding: 0.1rem 0 0.5rem; white-space: normal; font-size: 0.82rem; color: var(--color-muted); }

.months { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: 1rem; }
.grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
.weekday { text-align: center; font-size: 0.7rem; color: var(--color-muted); }
.day {
  position: relative;
  height: 2.1rem;
  padding: 0.1rem 0.2rem;
  border-radius: 0.3rem;
  font-size: 0.65rem;
  line-height: 1.2;
  color: var(--color-muted);
  background: color-mix(in srgb, var(--color-muted) 10%, transparent);
}
.day b { position: absolute; right: 0.2rem; bottom: 0.1rem; font-size: 0.72rem; }
.day.outside { visibility: hidden; }
.l1 { background: #ddd0fb; color: #2a2333; }
.l2 { background: #a585ee; color: #1c1130; }
.l3 { background: #5b2bbd; color: #fff; }
.l4 { background: #cccccc; color: #2a2333; }
.legend { display: flex; flex-wrap: wrap; gap: 0.3rem 0.9rem; margin: 0.6rem 0 0.2rem !important; }
.legend i { display: inline-block; width: 0.75rem; height: 0.75rem; margin-right: 0.3rem; border-radius: 0.2rem; vertical-align: -0.1rem; }
.letter { margin-right: 0.8rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
