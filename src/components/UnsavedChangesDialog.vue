<template>
  <AppDialog :title="title" :message="message" @dismiss="$emit('stay')">
    <template #actions>
      <AppButton variant="primary" size="lg" class="full" @click="$emit('confirm')">{{ confirmLabel }}</AppButton>
      <AppButton variant="muted" ghost size="lg" class="full" @click="$emit('stay')">{{ stayLabel }}</AppButton>
      <AppButton variant="danger" ghost size="lg" class="full" @click="$emit('discard')">{{ discardLabel }}</AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

defineProps<{
  title: string
  message: string
  stayLabel: string
  confirmLabel: string
  discardLabel: string
}>()
defineEmits<{ stay: []; confirm: []; discard: [] }>()
</script>

<style scoped>
.full {
  flex-basis: 100% !important;
}
</style>
