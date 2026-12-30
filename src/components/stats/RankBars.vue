<template>
  <section>
    <h2>{{ title }}</h2>
    <template v-if="items.length">
      <ul class="rank">
        <li v-for="item in items" :key="item.label">
          <span class="rank-label">{{ item.label }}</span>
          <span class="rank-value">{{ item.pct }} %</span>
          <span class="rank-track" aria-hidden="true"><span class="rank-fill" :style="{ width: `${item.pct}%` }" /></span>
          <span class="rank-note">{{ item.note }}</span>
        </li>
      </ul>
      <p v-if="note" class="rank-foot">{{ note }}</p>
      <button type="button" class="link-btn" @click="$emit('detail')">
        {{ detailLabel }}
        <ChevronRight :size="16" aria-hidden="true" />
      </button>
    </template>
    <p v-else class="rank-foot">{{ emptyText }}</p>
  </section>
</template>

<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'

defineProps<{
  title: string
  items: { label: string; pct: number; note: string }[]
  note?: string
  detailLabel: string
  emptyText: string
}>()
defineEmits<{ detail: [] }>()
</script>

<style scoped>
.rank { display: flex; flex-direction: column; gap: 0.85rem; }
.rank li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.2rem 0.75rem;
  align-items: baseline;
}
.rank-label { font-size: 0.95rem; line-height: 1.3; overflow-wrap: anywhere; }
.rank-value { font-size: 0.95rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.rank-track {
  grid-column: 1 / -1;
  height: 0.45rem;
  border-radius: 0.25rem;
  background: color-mix(in srgb, var(--color-muted) 18%, transparent);
}
.rank-fill { display: block; height: 100%; border-radius: 0.25rem; background: var(--color-accent); }
.rank-note { grid-column: 1 / -1; font-size: 0.78rem; line-height: 1.3; color: var(--color-muted); }
.rank-foot { margin-top: 0.75rem; font-size: 0.85rem; line-height: 1.45; color: var(--color-muted); }
h2 + .rank-foot { margin-top: 0; }
</style>
