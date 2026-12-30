<template>
  <section>
    <h2>Quand elles commencent</h2>
    <p class="moment-insight">{{ momentInsight(grid) }}</p>
    <table class="moment-grid">
      <caption class="sr-only">Nombre de crises par jour de la semaine et moment de la journée</caption>
      <thead>
        <tr>
          <td></td>
          <th v-for="d in WEEKDAYS" :key="d" scope="col"><abbr :title="d">{{ d[0].toUpperCase() }}</abbr></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in grid" :key="MOMENTS[i]">
          <th scope="row">{{ MOMENTS[i] }}<span>{{ hours[i] }}</span></th>
          <td v-for="(count, d) in row" :key="d">
            <span
              class="moment-cell"
              :style="count ? { background: `color-mix(in srgb, var(--color-accent) ${12 + (count / max) * 43}%, var(--color-surface))` } : undefined"
              :title="`${WEEKDAYS[d]}, ${MOMENTS[i].toLowerCase()} : ${plural(count, 'crise')}`"
            ><template v-if="count">{{ count }}</template><span v-else class="sr-only">0</span></span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Migraine } from '../../types/migraine'
import { MOMENTS, WEEKDAYS, momentGrid, momentInsight } from '../../utils/statsOverview'
import { plural } from '../../utils/text'

const props = defineProps<{ migraines: Migraine[] }>()
const hours = ['0h à 6h', '6h à 12h', '12h à 18h', '18h à 24h']
const grid = computed(() => momentGrid(props.migraines))
const max = computed(() => Math.max(1, ...grid.value.flat()))
</script>

<style scoped>
.moment-insight { font-size: 0.95rem; line-height: 1.4; }
.moment-grid {
  width: 100%;
  margin-top: 0.6rem;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 2px;
}
.moment-grid thead td { width: 5.2rem; }
.moment-grid th { font-size: 0.8rem; font-weight: 500; color: var(--color-muted); padding: 0; }
.moment-grid abbr { text-decoration: none; }
.moment-grid tbody th { text-align: left; line-height: 1.2; color: var(--color-text); }
.moment-grid tbody th span { display: block; font-size: 0.72rem; font-weight: 400; color: var(--color-muted); }
.moment-grid tbody td { padding: 0; }
.moment-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2.25rem;
  border-radius: 4px;
  font-size: 0.82rem;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
  background: color-mix(in srgb, var(--color-muted) 12%, transparent);
}
</style>
