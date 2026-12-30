<template>
  <span v-if="unseen.count" class="news-badge">
    <span aria-hidden="true">{{ unseen.count > 99 ? '99+' : unseen.count }}</span>
    <span class="sr-only">{{ plural(unseen.count, 'crise non vue', 'crises non vues') }},</span>
  </span>
</template>

<script setup lang="ts">
import { useUnseenStore } from '../stores/unseen'
import { plural } from '../utils/text'

const unseen = useUnseenStore()
</script>

<style scoped>
.news-badge {
  position: absolute;
  min-width: 1.15rem;
  height: 1.15rem;
  padding: 0 0.25rem;
  box-sizing: border-box;
  border-radius: 1rem;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  box-shadow: 0 0 0 2px var(--color-surface);
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.15rem;
  text-align: center;
  pointer-events: none;
}
</style>
