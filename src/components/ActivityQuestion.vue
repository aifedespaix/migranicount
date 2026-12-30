<template>
  <div class="activity" role="group" aria-label="As-tu dû arrêter tes activités ?">
    <span class="activity-label">As-tu dû arrêter tes activités ? <span class="activity-optional">(facultatif)</span></span>
    <span class="activity-pills">
      <button
        v-for="o in options"
        :key="o.label"
        type="button"
        class="pill-btn activity-pill"
        :class="{ active: model === o.value }"
        :aria-pressed="model === o.value"
        @click="model = model === o.value ? null : o.value"
      >{{ o.label }}</button>
    </span>
  </div>
</template>

<script setup lang="ts">
const model = defineModel<boolean | null>({ default: null })
const options = [{ label: 'Oui', value: true }, { label: 'Non', value: false }]
</script>

<style scoped>
.activity {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.activity-label {
  flex: 1 1 12rem;
  font-size: 0.88rem;
  line-height: 1.35;
}
.activity-optional {
  color: var(--color-muted);
}
.activity-pills {
  display: flex;
  gap: 0.4rem;
}
.activity-pill {
  min-width: 3.5rem;
  min-height: 2.75rem;
}
</style>
