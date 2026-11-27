<script setup lang="ts">
import type { Draft } from '../../core/editor/types'
import TransportButton from '../ui/TransportButton.vue'

const props = defineProps<{ saved: Draft; hasChart: boolean }>()
const emit = defineEmits<{ resume: []; fresh: []; cancel: [] }>()

const words = props.saved.lines.reduce((n, l) => n + l.words.filter((w) => w.input && w.timeMs !== null).length, 0)
</script>

<template>
  <main class="start">
    <h1>Há um rascunho salvo</h1>
    <p class="dim">
      <strong>{{ saved.meta.title || 'Sem título' }}</strong>: {{ words }} palavras com tempo e {{ saved.notes.length }}
      notas.
    </p>
    <div class="actions">
      <TransportButton @click="emit('resume')">Continuar rascunho</TransportButton>
      <TransportButton variant="quiet" @click="emit('fresh')">
        {{ hasChart ? 'Começar do chart carregado' : 'Começar do zero' }}
      </TransportButton>
    </div>
    <p class="dim small">Começar de novo substitui o rascunho salvo.</p>
    <button type="button" class="cancel" @click="emit('cancel')">Voltar</button>
  </main>
</template>

<style scoped>
.start {
  min-height: 100%;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 1rem;
  padding: 2rem 1rem;
  text-align: center;
}
h1 {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(1.8rem, 5vw, 2.6rem);
  color: var(--amber);
}
p {
  margin: 0;
}
.small {
  font-size: 0.9rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: center;
}
.cancel {
  border: 0;
  background: none;
  color: var(--dim);
  font-weight: 700;
  cursor: pointer;
}
</style>
