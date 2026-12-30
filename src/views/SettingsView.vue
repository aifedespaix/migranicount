<template>
  <div class="settings-view">
    <h1>Réglages</h1>

    <div class="settings-grid">
    <section>
      <h2>Apparence</h2>

      <p class="field-label">Thème</p>
      <div class="pill-group">
        <button
          type="button"
          class="pill-btn"
          :class="{ active: !settings.softMode && settings.theme === 'light' }"
          @click="settings.setTheme('light')"
        >
          Clair
        </button>
        <button
          type="button"
          class="pill-btn"
          :class="{ active: !settings.softMode && settings.theme === 'dark' }"
          @click="settings.setTheme('dark')"
        >
          Sombre
        </button>
        <button
          type="button"
          class="pill-btn"
          :class="{ active: !settings.softMode && settings.theme === 'auto' }"
          @click="settings.setTheme('auto')"
        >
          Auto
        </button>
        <button
          type="button"
          class="pill-btn"
          :class="{ active: settings.resolvedTheme === 'migraine' }"
          @click="settings.setTheme('migraine')"
        >
          Doux
        </button>
      </div>
      <p class="field-hint">
        « Doux » : couleurs sombres et apaisées, sans animation, pour les moments de crise. Le bouton
        lune en haut de l'écran l'active en un appui, sur cet appareil seulement.
      </p>

      <p class="field-label">Police</p>
      <div class="font-options">
        <button
          type="button"
          class="font-option"
          :class="{ active: settings.dyslexicFont === 'none' }"
          @click="settings.setDyslexicFont('none')"
        >
          <span class="font-preview">Aa Bb Cc</span>
          <span class="font-option-label">Normale</span>
        </button>
        <button
          type="button"
          class="font-option"
          :class="{ active: settings.dyslexicFont === 'lexend' }"
          @click="settings.setDyslexicFont('lexend')"
        >
          <span class="font-preview" style="font-family: 'Lexend', sans-serif">Aa Bb Cc</span>
          <span class="font-option-label">Lexend</span>
        </button>
      </div>
    </section>

    <section>
      <h2>Confidentialité</h2>
      <p class="field-label">Statistiques anonymes</p>
      <p class="field-hint">
        Migracount utilise Umami, un outil de mesure d'audience auto-hébergé, sans cookie ni
        donnée personnelle. <RouterLink to="/confidentialite/">En savoir plus</RouterLink>.
      </p>
      <div class="pill-group">
        <button
          type="button"
          class="pill-btn"
          :class="{ active: settings.analyticsEnabled }"
          @click="settings.setAnalyticsEnabled(true)"
        >
          Activées
        </button>
        <button
          type="button"
          class="pill-btn"
          :class="{ active: !settings.analyticsEnabled }"
          @click="settings.setAnalyticsEnabled(false)"
        >
          Désactivées
        </button>
      </div>
    </section>

    <section>
      <h2>Données</h2>
      <div class="data-actions">
        <button class="action-btn" @click="doExport">
          <span aria-hidden="true">⬇</span> Exporter mes données
        </button>
        <label class="action-btn import-label">
          <span aria-hidden="true">⬆</span> Importer un fichier
          <input type="file" accept="application/json" class="sr-only" @change="onFileSelected" />
        </label>
        <p v-if="importError" class="import-error" role="alert">{{ importError }}</p>
      </div>
    </section>

    <section>
      <h2>Version de l'appli</h2>
      <p class="version-line">Version du {{ versionLabel }}</p>
      <p class="version-line" role="status">{{ updateLabel }}</p>
      <div class="data-actions">
        <button
          type="button"
          class="action-btn"
          :disabled="appUpdate.phase === 'checking' || appUpdate.phase === 'updating'"
          @click="updateReady ? installUpdate() : checkForUpdate()"
        >
          {{ updateReady ? 'Mettre à jour' : 'Vérifier la mise à jour' }}
        </button>
      </div>
      <p class="version-line">La mise à jour ne touche pas à tes migraines. Ne vide pas les données du site : tu perdrais celles qui ne sont pas synchronisées.</p>
    </section>
    </div>

    <ConfirmDialog
      v-if="pending"
      title="Remplacer tes données ?"
      :message="importMessage"
      confirm-label="Remplacer"
      cancel-label="Annuler"
      @confirm="confirmImport"
      @cancel="pending = null"
      @dismiss="pending = null"
    >
      <button v-if="migraines.migraines.length" type="button" class="action-btn backup-btn" @click="doExport">
        <span aria-hidden="true">⬇</span> Sauvegarder d'abord mes données actuelles
      </button>
    </ConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportAll, importAll, parseExport } from '../storage/migraineRepository'
import { useSettingsStore } from '../stores/settings'
import { useMigrainesStore } from '../stores/migraines'
import { useAuthStore } from '../stores/auth'
import { APP_VERSION, appUpdate, checkForUpdate, installUpdate } from '../lib/appUpdate'
import { plural } from '../utils/text'
import ConfirmDialog from '../components/ConfirmDialog.vue'

const settings = useSettingsStore()
const migraines = useMigrainesStore()
const auth = useAuthStore()
const pending = ref<{ json: string; count: number } | null>(null)
const importError = ref('')

const versionLabel = new Date(APP_VERSION).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
const updateReady = computed(() => appUpdate.phase === 'available' || appUpdate.phase === 'failed')
const updateLabel = computed(() => {
  switch (appUpdate.phase) {
    case 'current': return "✓ L'appli est à jour."
    case 'checking': return 'Vérification…'
    case 'available': return 'Une nouvelle version est disponible.'
    case 'failed': return "La mise à jour n'a pas abouti. Vérifie ta connexion, puis réessaie."
    case 'updating': return "Mise à jour en cours, l'appli va se recharger…"
    case 'offline': return "Impossible de vérifier pour l'instant."
    default: return 'Mise à jour pas encore vérifiée.'
  }
})

const importMessage = computed(() => {
  const current = plural(migraines.migraines.length, 'crise actuelle sera remplacée', 'crises actuelles seront remplacées')
  const cloud = auth.isLoggedIn
    ? " Ton compte est connecté : les crises déjà présentes dans le cloud reviendront à la prochaine synchronisation, et celles du fichier que tu avais supprimées seront rétablies."
    : ''
  return `${current} par ${plural(pending.value?.count ?? 0, 'crise')} du fichier.${cloud}`
})

function doExport() {
  const json = exportAll()
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `migracount-export-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

const INVALID_FILE =
  "Ce fichier n'est pas un export Migracount valide. Rien n'a été modifié. Choisis un fichier « migracount-export-….json »."

async function onFileSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  // Permet de choisir à nouveau le même fichier.
  input.value = ''
  if (!file) return
  importError.value = ''
  try {
    const json = await file.text()
    pending.value = { json, count: parseExport(json).migraines.length }
  } catch {
    importError.value = INVALID_FILE
  }
}

function confirmImport() {
  if (!pending.value) return
  importAll(pending.value.json)
  location.reload()
}
</script>

<style scoped>
.settings-view {
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  text-align: left;
}
h1 {
  margin: 0 0 1rem;
  font-size: 1.5rem;
  letter-spacing: normal;
}
.version-line {
  margin: 0 0 0.6rem;
  font-size: 0.9rem;
  line-height: 1.4;
}
section {
  margin-bottom: 2rem;
}
@media (min-width: 768px) {
  .settings-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
    gap: 1rem;
    align-items: start;
  }
  section {
    margin: 0;
    padding: 1.25rem;
    border-radius: 0.75rem;
    background: var(--color-surface);
  }
}
.import-error {
  font-size: 0.88rem;
  color: var(--color-danger);
}
.backup-btn {
  width: 100%;
  margin-bottom: 1.25rem;
}
.import-label:focus-within {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
.font-options {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}
.font-option {
  flex: 1;
  min-width: 7rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 0.75rem 0.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-muted);
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
}
.font-option.active {
  border-color: var(--color-accent);
  border-width: 2px;
}
.font-preview {
  font-size: 1.1rem;
}
.font-option-label {
  font-size: 0.8rem;
  color: var(--color-muted);
}
.data-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 24rem;
}
.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.25rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-muted);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.action-btn:hover {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 5%, var(--color-surface));
}
.import-label {
  cursor: pointer;
}
.field-hint {
  font-size: 0.82rem;
  color: var(--color-muted);
  margin: 0 0 1rem;
  line-height: 1.4;
}
.field-hint a {
  color: var(--color-accent);
}
</style>
