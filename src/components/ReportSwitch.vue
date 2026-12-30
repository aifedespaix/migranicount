<template>
  <label class="switch">
    <span class="switch-text">
      <span>{{ label }}</span>
      <span class="switch-detail">{{ detail }}</span>
    </span>
    <input v-model="model" type="checkbox" role="switch" />
    <span class="switch-track" aria-hidden="true" />
  </label>
</template>

<script setup lang="ts">
const model = defineModel<boolean>({ required: true })
defineProps<{ label: string; detail: string }>()
</script>

<style scoped>
.switch { position: relative; display: flex; align-items: center; gap: 0.75rem; min-height: 3.25rem; padding: 0.35rem 0; cursor: pointer; }
.switch + .switch { border-top: 1px solid color-mix(in srgb, var(--color-muted) 20%, transparent); }
.switch-text { flex: 1; display: flex; flex-direction: column; font-size: 0.95rem; line-height: 1.35; }
.switch-detail { font-size: 0.82rem; color: var(--color-muted); }
input { position: absolute; opacity: 0; }
.switch-track { flex-shrink: 0; position: relative; width: 2.75rem; height: 1.6rem; border-radius: 1rem; background: color-mix(in srgb, var(--color-muted) 60%, var(--color-surface)); transition: background 0.15s ease; }
.switch-track::after { content: ''; position: absolute; top: 0.2rem; left: 0.2rem; width: 1.2rem; height: 1.2rem; border-radius: 50%; background: var(--color-surface); transition: transform 0.15s ease; }
input:checked + .switch-track { background: var(--color-accent); }
input:checked + .switch-track::after { transform: translateX(1.15rem); }
input:focus-visible + .switch-track { outline: 2px solid var(--color-accent); outline-offset: 2px; }
</style>
