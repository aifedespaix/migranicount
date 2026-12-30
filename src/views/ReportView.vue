<template>
  <TaskPage :title="showing ? 'Bilan migraine' : 'Bilan pour le médecin'" :back-label="showing ? 'Fermer le bilan' : 'Retour'" @back="back">
    <p v-if="!report" class="intro">Note au moins une crise pour préparer un bilan.</p>

    <ReportScreen v-else-if="showing" :report="report" :options="options" />

    <div v-else class="prep">
      <p class="intro">Choisis ce que ton médecin verra, puis montre-lui ton téléphone ou donne-lui le PDF.</p>

      <div class="range" role="radiogroup" aria-label="Période du bilan">
        <label v-for="m in ([3, 6, 12] as const)" :key="m" :class="{ active: options.months === m }">
          <input v-model="options.months" type="radio" name="report-months" :value="m" />{{ m }} mois
        </label>
      </div>
      <p class="hint">{{ periodText(report) }}, {{ countsText(report) }}.</p>

      <section class="card">
        <label for="report-questions" class="card-title">Mes questions</label>
        <textarea
          id="report-questions"
          v-model="options.questions"
          rows="3"
          maxlength="800"
          placeholder="Ce que tu ne veux pas oublier de demander ou de signaler, une ligne par sujet"
        />
      </section>

      <section class="card">
        <h2 class="card-title">Ce que le médecin verra</h2>
        <ReportSwitch v-for="x in MAIN" :key="x.key" v-model="options.sections[x.key]" :label="x.label" :detail="x.detail" />
      </section>

      <section class="card">
        <h2 class="card-title">À toi de voir</h2>
        <ReportSwitch v-model="options.showName" label="Mon nom" detail="Utile sur un papier ou un PDF" />
        <input v-if="options.showName" v-model="options.name" type="text" class="name" maxlength="80" autocomplete="name" aria-label="Nom à afficher" placeholder="Nom et prénom" />
        <ReportSwitch v-model="options.sections.declencheurs" label="Déclencheurs" detail="Ils peuvent parler de ta vie privée" />
        <ReportSwitch v-model="options.sections.notes" label="Notes personnelles" detail="Telles que tu les as écrites" />
      </section>
    </div>

    <template v-if="report && !showing" #footer>
      <div class="actions">
        <AppButton variant="primary" size="lg" class="show" @click="router.push({ name: 'bilan', query: { vue: 'medecin' } })">
          <Eye :size="18" /> Montrer au médecin
        </AppButton>
        <AppButton variant="primary" ghost size="lg" :disabled="!pdf" @click="send"><Send :size="17" /> Envoyer</AppButton>
        <AppButton variant="primary" ghost size="lg" :disabled="!pdf" @click="download"><Download :size="17" /> Télécharger</AppButton>
        <p v-if="failed" class="error" role="alert">Le PDF n'a pas pu être créé. Ferme cette page, puis rouvre-la.</p>
      </div>
    </template>
  </TaskPage>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Download, Eye, Send } from 'lucide-vue-next'
import AppButton from '../components/AppButton.vue'
import ReportScreen from '../components/ReportScreen.vue'
import ReportSwitch from '../components/ReportSwitch.vue'
import TaskPage from '../components/TaskPage.vue'
import { useMedocsFavorisStore } from '../stores/medocsFavoris'
import { useMigrainesStore } from '../stores/migraines'
import { useToastStore } from '../stores/toast'
import { todayISO } from '../utils/date'
import { buildReport, countsText, periodText } from '../utils/report'
import { loadReportOptions, saveReportOptions, type ReportSection } from '../utils/reportOptions'
import { withoutCopies } from '../utils/statsOverview'

// `/bilan` : préparation. `/bilan?vue=medecin` : ce que le médecin lit, sans les réglages.
const route = useRoute()
const router = useRouter()
const migraines = useMigrainesStore()
const medocs = useMedocsFavorisStore()
const toastStore = useToastStore()

const MAIN: { key: ReportSection; label: string; detail: string }[] = [
  { key: 'essentiel', label: 'L’essentiel', detail: 'Jours de migraine, intensité, durée' },
  { key: 'medicaments', label: 'Médicaments de crise', detail: 'Jours de prise et soulagement' },
  { key: 'traitement', label: 'Traitement de fond', detail: 'Avant et depuis' },
  { key: 'calendrier', label: 'Calendrier', detail: 'Les 3 derniers mois, jour par jour' },
  { key: 'symptomes', label: 'Symptômes et zone', detail: 'Aura, nausée, côté touché' },
]

const showing = computed(() => route.query.vue === 'medecin')

/** Du bilan à sa préparation, puis à la page d'où l'on vient. Pas `useLeavePage` : il ne sert qu'une
 *  fois, et passer du bilan à la préparation compte déjà comme un départ. */
function back() {
  const previous = history.state?.back
  if (showing.value) {
    if (previous === '/bilan') router.back()
    else void router.replace({ name: 'bilan' })
  } else if (previous && !String(previous).startsWith('/bilan')) router.back()
  else void router.replace({ name: 'stats' })
}
const options = ref(loadReportOptions())
const report = computed(() =>
  buildReport(withoutCopies(migraines.migraines, migraines.duplicates), medocs.favoris, options.value.months),
)

// Le PDF est prêt avant l'appui : le partage du téléphone n'est permis qu'en réponse directe à un geste.
const pdf = shallowRef<File | null>(null)
const failed = ref(false)
let version = 0
let timer: ReturnType<typeof setTimeout> | undefined

async function prepare() {
  const mine = ++version
  const current = report.value
  if (!current) return
  try {
    const { buildReportPdf } = await import('../lib/reportPdf')
    const bytes = await buildReportPdf(current, options.value)
    if (mine !== version) return
    pdf.value = new File([bytes as BlobPart], `bilan-migraine-${todayISO()}.pdf`, { type: 'application/pdf' })
    failed.value = false
  } catch (err) {
    if (mine !== version) return
    console.error('Bilan : échec du PDF', err)
    failed.value = true
  }
}

watch([options, report], () => {
  saveReportOptions(options.value)
  // L'ancien fichier ne correspond plus à ce qui est coché : ne pas pouvoir l'envoyer.
  pdf.value = null
  version++
  clearTimeout(timer)
  timer = setTimeout(prepare, 250)
}, { deep: true })
void prepare()
onUnmounted(() => { clearTimeout(timer); version++ })

function save(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function download() {
  if (!pdf.value) return
  save(pdf.value)
  toastStore.add({ type: 'success', message: 'PDF téléchargé' })
}

async function send() {
  const file = pdf.value
  if (!file) return
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Bilan migraine' })
      return
    } catch (err) {
      // Fermer le menu de partage n'est pas une erreur.
      if ((err as DOMException)?.name === 'AbortError') return
    }
  }
  // Un site ne peut pas joindre un fichier à un mail : le télécharger, puis ouvrir un message à compléter.
  save(file)
  toastStore.add({ type: 'info', message: 'PDF téléchargé : joins-le au message qui s’ouvre', duration: 10_000 })
  window.location.href = `mailto:?subject=${encodeURIComponent('Bilan migraine')}`
}
</script>

<style scoped>
.prep { display: flex; flex-direction: column; gap: 0.75rem; max-width: 40rem; margin: 0 auto; }
.intro, .hint { margin: 0; color: var(--color-muted); font-size: 0.9rem; line-height: 1.45; }
.range { display: flex; padding: 0.2rem; border-radius: 0.75rem; background: color-mix(in srgb, var(--color-muted) 16%, var(--color-bg)); }
.range label { position: relative; flex: 1; display: flex; align-items: center; justify-content: center; min-height: 2.75rem; border-radius: 0.6rem; font-size: 0.9rem; color: var(--color-muted); cursor: pointer; }
.range label.active { background: var(--color-surface); color: var(--color-text); font-weight: 600; }
.range label:has(:focus-visible) { outline: 2px solid var(--color-accent); }
.range input { position: absolute; opacity: 0; pointer-events: none; }
.card { padding: 0.9rem 1rem; border-radius: 0.75rem; background: var(--color-bg); }
.card-title { display: block; margin: 0 0 0.4rem; font-size: 1rem; font-weight: 600; }
textarea, .name { width: 100%; box-sizing: border-box; padding: 0.7rem 0.8rem; border: 1px solid color-mix(in srgb, var(--color-muted) 55%, transparent); border-radius: 0.6rem; background: var(--color-surface); color: var(--color-text); font: inherit; font-size: 1rem; }
textarea { resize: vertical; line-height: 1.4; }
.name { margin-bottom: 0.6rem; }
.actions { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; width: 100%; max-width: 40rem; margin: 0 auto; }
.show { grid-column: 1 / -1; }
.error { grid-column: 1 / -1; margin: 0; font-size: 0.85rem; color: var(--color-danger); }
</style>
