<script setup lang="ts">
import type { Stats } from '../../core/types'
import TransportButton from '../ui/TransportButton.vue'
import VuMeter from '../ui/VuMeter.vue'

defineProps<{ stats: Stats; title?: string; playtest?: boolean }>()
const emit = defineEmits<{ again: []; changeFiles: []; backToEditor: [] }>()
</script>

<template>
  <main class="results">
    <p v-if="title" class="dim song">{{ title }}</p>
    <VuMeter :value="stats.accuracy" />
    <p class="accuracy">{{ stats.accuracy.toFixed(1) }}%</p>
    <p class="dim">de acurácia, com combo máximo de {{ stats.maxCombo }}</p>

    <table class="counts">
      <tbody>
        <tr class="perfect"><th>Perfect</th><td>{{ stats.perfect }}</td></tr>
        <tr class="good"><th>Good</th><td>{{ stats.good }}</td></tr>
        <tr class="miss"><th>Miss</th><td>{{ stats.miss }}</td></tr>
        <tr class="stray"><th>Toques perdidos</th><td>{{ stats.stray }}</td></tr>
      </tbody>
    </table>

    <div class="actions">
      <template v-if="playtest">
        <TransportButton @click="emit('backToEditor')">Voltar ao editor</TransportButton>
        <TransportButton icon="restart" variant="quiet" @click="emit('again')">Jogar o trecho de novo</TransportButton>
      </template>
      <template v-else>
        <TransportButton icon="restart" @click="emit('again')">Jogar de novo</TransportButton>
        <TransportButton variant="quiet" @click="emit('changeFiles')">Trocar arquivos</TransportButton>
      </template>
    </div>
  </main>
</template>

<style scoped>
.results {
  min-height: 100%;
  display: grid;
  align-content: center;
  justify-items: center;
  padding: 2rem 1rem;
  text-align: center;
}
p {
  margin: 0;
}
.song {
  margin-bottom: 1rem;
}
.accuracy {
  font-family: var(--font-display);
  font-size: clamp(2.6rem, 9vw, 4rem);
  line-height: 1;
  margin-top: 0.5rem;
  color: var(--amber);
  text-shadow: 3px 3px 0 var(--crimson);
}
.counts {
  margin: 1.75rem 0;
  border-collapse: collapse;
  min-width: min(320px, 100%);
}
.counts th,
.counts td {
  padding: 0.45rem 0;
  border-bottom: 1px solid var(--line);
}
.counts th {
  text-align: left;
  font-weight: 700;
}
.counts td {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}
.perfect th {
  color: var(--perfect);
}
.good th {
  color: var(--good);
}
.miss th {
  color: var(--miss);
}
.stray th {
  color: var(--stray);
}
.actions {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  justify-content: center;
}
</style>
