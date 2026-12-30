<template>
  <AppDialog
    title="Supprimer mon compte"
    message="Cette action est irréversible. Toutes tes données seront définitivement effacées."
    @dismiss="!deleting && $emit('dismiss')"
  >
    <label class="instruction">
      <span>Tape <strong>SUPPRIMER</strong> pour confirmer :</span>
      <input
        v-model="confirmText"
        type="text"
        placeholder="SUPPRIMER"
        :disabled="deleting"
        autocomplete="off"
      />
    </label>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template #actions>
      <AppButton variant="muted" ghost size="lg" :disabled="deleting" @click="$emit('cancel')">Annuler</AppButton>
      <AppButton
        variant="danger"
        size="lg"
        :disabled="confirmText !== 'SUPPRIMER' || deleting"
        @click="$emit('confirm')"
      >
        {{ deleting ? 'Suppression…' : 'Supprimer définitivement' }}
      </AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

defineProps<{ deleting: boolean; error: string }>()
defineEmits<{ confirm: []; cancel: []; dismiss: [] }>()

const confirmText = ref('')
</script>

<style scoped>
.instruction {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1rem;
  font-size: 0.9rem;
}
input {
  box-sizing: border-box;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-muted);
  border-radius: 0.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 1rem;
}
input:disabled {
  opacity: 0.6;
}
.error {
  margin: 0 0 1rem;
  font-size: 0.875rem;
  color: var(--color-danger);
}
</style>
