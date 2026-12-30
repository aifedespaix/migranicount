<template>
  <section class="meter-card" aria-labelledby="meter-title">
    <h2 id="meter-title">Jours avec médicament</h2>
    <p class="meter-value"><strong>{{ days }}</strong> sur les 30 derniers jours</p>

    <div class="meter" aria-hidden="true">
      <div class="meter-track">
        <span class="meter-fill" :class="level" :style="{ width: position(Math.min(days, max)) }" />
        <span class="meter-mark" :style="{ left: position(MEDICATION_WATCH_DAYS) }" />
        <span class="meter-mark" :style="{ left: position(overuse.limit) }" />
      </div>
      <div class="meter-scale">
        <span :style="{ left: position(MEDICATION_WATCH_DAYS) }">{{ MEDICATION_WATCH_DAYS }}</span>
        <span :style="{ left: position(overuse.limit) }">{{ overuse.limit }}</span>
      </div>
    </div>

    <p class="meter-status" :class="level">
      <component :is="level === 'ok' ? Check : TriangleAlert" :size="17" aria-hidden="true" />
      <span>{{ status }}</span>
    </p>
    <button type="button" class="link-btn" @click="$emit('detail')">
      Voir mois par mois
      <ChevronRight :size="16" aria-hidden="true" />
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Check, ChevronRight, TriangleAlert } from 'lucide-vue-next'
import { MEDICATION_WATCH_DAYS } from '../../utils/medicationOveruse'

const props = defineProps<{
  /** Tous les jours avec médicament. */
  days: number
  /** Ceux qui comptent pour la surconsommation, et le repère qui s'y applique. */
  overuse: { days: number; limit: number }
}>()
defineEmits<{ detail: [] }>()

const max = computed(() => props.overuse.limit + 5)
const position = (n: number) => `${(n / max.value) * 100}%`

const level = computed(() =>
  props.overuse.days >= props.overuse.limit ? 'high' : props.days >= MEDICATION_WATCH_DAYS ? 'watch' : 'ok',
)
const status = computed(
  () => ({
    ok: `Sous le repère de ${MEDICATION_WATCH_DAYS} jours.`,
    watch: `Repère de ${MEDICATION_WATCH_DAYS} jours atteint. Des prises trop fréquentes peuvent entretenir les maux de tête.`,
    high: `Repère de ${props.overuse.limit} jours atteint. Des prises aussi fréquentes peuvent entretenir les maux de tête : parles-en à ton médecin.`,
  })[level.value],
)
</script>

<style scoped>
.meter-value { font-size: 0.9rem; color: var(--color-muted); }
.meter-value strong {
  font-size: 1.7rem;
  font-weight: 700;
  color: var(--color-text);
  margin-right: 0.15rem;
}
.meter { margin-top: 0.6rem; }
.meter-track {
  position: relative;
  height: 0.7rem;
  border-radius: 0.35rem;
  background: color-mix(in srgb, var(--color-muted) 18%, transparent);
}
.meter-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 0.35rem;
  background: var(--color-accent);
}
.meter-fill.watch { background: var(--color-warning); }
.meter-fill.high { background: var(--color-danger); }
.meter-mark {
  position: absolute;
  top: -0.2rem;
  bottom: -0.2rem;
  width: 2px;
  margin-left: -1px;
  background: var(--color-text);
}
.meter-scale { position: relative; height: 1.45rem; font-size: 0.78rem; color: var(--color-muted); }
.meter-scale span { position: absolute; top: 0.4rem; line-height: 1; transform: translateX(-50%); }
.meter-status {
  display: flex;
  gap: 0.4rem;
  margin-top: 0.4rem;
  font-size: 0.85rem;
  line-height: 1.4;
}
.meter-status svg { flex-shrink: 0; margin-top: 0.1rem; color: var(--color-success); }
.meter-status.watch svg { color: var(--color-warning); }
.meter-status.high svg { color: var(--color-danger); }
</style>
