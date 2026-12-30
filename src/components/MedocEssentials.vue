<template>
  <div class="essentials">
    <label class="name">
      <span class="label">Nom</span>
      <input v-model="form.nom" class="box" required autocomplete="off" />
    </label>
    <div class="kinds" role="radiogroup" aria-label="Type de médicament">
      <label v-for="k in KINDS" :key="k.label" class="kind" :class="{ active: form.isLongTermTreatment === k.value }">
        <input v-model="form.isLongTermTreatment" type="radio" name="kind" :value="k.value" />
        <component :is="k.icon" :size="16" aria-hidden="true" />
        {{ k.label }}
      </label>
    </div>
    <div class="doses">
      <label>
        <span class="label">Prises par jour</span>
        <span class="box unit">
          <input v-model.number="form.posologieParJour" type="number" inputmode="numeric" min="1" max="24" placeholder="–" />
          <span aria-hidden="true">{{ form.isLongTermTreatment ? 'par jour' : 'max' }}</span>
        </span>
      </label>
      <label>
        <span class="label">Entre deux prises</span>
        <span class="box unit">
          <input v-model.number="form.intervalleHeures" type="number" inputmode="decimal" min="0.5" max="48" step="0.5" placeholder="–" />
          <span aria-hidden="true">heures</span>
        </span>
      </label>
    </div>
    <p v-if="hint" class="hint">
      <span>{{ hint }}</span>
      <button v-if="differs" type="button" @click="useOfficial">Reprendre</button>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Shield, Zap } from 'lucide-vue-next'
import { otherDose, referenceValues } from '../lib/medocReference'
import { referenceFor } from '../lib/molecules'
import { plural } from '../utils/text'
import type { MedocForm } from '../utils/medocForm'

const form = defineModel<MedocForm>({ required: true })

const KINDS = [
  { value: false, label: 'Pour une crise', icon: Zap },
  { value: true, label: 'Traitement de fond', icon: Shield },
]

const med = computed(() => referenceFor(form.value.nom))
const official = computed(() => referenceValues(form.value.nom))
// Un champ vide a déjà son bouton « Remplir » sur la page.
const differs = computed(() =>
  (['posologieParJour', 'intervalleHeures'] as const).some((f) => official.value[f] && form.value[f] && official.value[f] !== form.value[f]),
)
const hint = computed(() => {
  if (!med.value?.source) return ''
  if (otherDose(form.value.nom, med.value)) return `La notice lue est celle de ${med.value.source.nom} : vérifie ces chiffres sur ta boîte.`
  const { posologieParJour: n, intervalleHeures: h } = official.value
  const parts = [n && `${plural(n, 'prise')} par jour${form.value.isLongTermTreatment ? '' : ' au maximum'}`, h && `${h} h entre deux prises`]
  const text = parts.filter(Boolean).join(', ')
  return text ? `Notice : ${text}.` : 'La source officielle ne donne pas ces chiffres : suis ton ordonnance.'
})
function useOfficial() {
  const { posologieParJour, intervalleHeures } = official.value
  if (posologieParJour) form.value.posologieParJour = posologieParJour
  if (intervalleHeures) form.value.intervalleHeures = intervalleHeures
}
</script>

<style scoped>
.essentials {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.label {
  display: block;
  margin-bottom: 0.35rem;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.box {
  box-sizing: border-box;
  width: 100%;
  min-height: 3rem;
  padding: 0 0.85rem;
  border: 1px solid color-mix(in srgb, var(--color-muted) 35%, transparent);
  border-radius: 0.75rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 1rem;
}
.box:focus-visible,
.box:focus-within {
  border-color: var(--color-accent);
  outline: 2px solid color-mix(in srgb, var(--color-accent) 35%, transparent);
}
.name .box {
  font-weight: 600;
}
.kinds {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
.kind {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  border-radius: 0.55rem;
  color: var(--color-muted);
  font-size: 0.88rem;
  cursor: pointer;
}
.kind input {
  position: absolute;
  opacity: 0;
}
.kind.active {
  background: var(--color-surface);
  color: var(--color-text);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}
.kind:has(:focus-visible) {
  outline: 2px solid var(--color-accent);
}
.doses {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
.unit {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.unit input {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  outline: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 1.15rem;
  font-weight: 600;
  appearance: textfield;
}
.unit input::-webkit-inner-spin-button {
  display: none;
}
.hint {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: -0.35rem 0 0;
  color: var(--color-muted);
  font-size: 0.85rem;
  line-height: 1.4;
}
.hint span {
  flex: 1;
}
.hint button {
  min-height: 2.75rem;
  padding: 0 0.25rem;
  border: none;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
</style>
