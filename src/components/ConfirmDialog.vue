<template>
  <AppDialog :title="title" :message="message" @dismiss="$emit('dismiss')">
    <slot />
    <template #actions>
      <AppButton variant="muted" ghost size="lg" @click="$emit('cancel')">{{ cancelLabel }}</AppButton>
      <AppButton :variant="safe ? 'primary' : 'danger'" size="lg" @click="$emit('confirm')">{{ confirmLabel }}</AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

// `safe` : l'action confirmée ne détruit rien, le bouton n'est donc pas rouge.
defineProps<{ title: string; message: string; confirmLabel: string; cancelLabel: string; safe?: boolean }>()
defineEmits<{ confirm: []; cancel: []; dismiss: [] }>()
</script>
