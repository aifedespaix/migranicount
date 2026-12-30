<template>
  <span class="default-mark" role="img" :aria-label="label" :title="label"><Lock :size="13" /></span>
</template>

<script setup lang="ts">
import { Lock } from 'lucide-vue-next'

const label = 'Fourni par l’appli, non modifiable'
</script>

<style scoped>
.default-mark {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--color-muted);
}
</style>
