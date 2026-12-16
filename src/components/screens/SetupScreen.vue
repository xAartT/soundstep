<script setup lang="ts">
import { computed } from 'vue'
import { metronomeHint } from '../../core/metronome'
import { trainingAvailability } from '../../core/training'
import type { AudioState, SetupStatus } from '../../core/setup'
import type { Chart } from '../../core/types'
import { EFFECTS_MODES, type EffectsMode } from '../../core/visual/preference'
import FileSlot from '../ui/FileSlot.vue'
import Fader from '../ui/Fader.vue'
import TransportButton from '../ui/TransportButton.vue'
import VinylRecord from '../ui/VinylRecord.vue'

const props = defineProps<{
  audioState: AudioState
  audioName: string | null
  chartName: string | null
  chart: Chart | null
  chartInvalid: boolean
  status: SetupStatus
  offset: number
  metronome: boolean
  effects: EffectsMode
  canEdit: boolean
}>()

const emit = defineEmits<{
  audioFile: [file: File]
  chartFile: [file: File]
  offsetChange: [value: number]
  metronomeChange: [on: boolean]
  effectsChange: [mode: EffectsMode]
  calibrate: []
  play: []
  train: []
  editor: []
}>()

const EFFECTS_NAMES: Record<EffectsMode, string> = { full: 'Completos', reduced: 'Reduzidos', off: 'Desligados' }

const tempoHint = computed(() => metronomeHint(props.chart))
const training = computed(() => trainingAvailability(props.status.canPlay, props.chart))
const audioSlot = computed(() => (props.audioState === 'none' ? 'empty' : props.audioState))
const chartSlot = computed(() => (!props.chartName ? 'empty' : props.chartInvalid ? 'error' : 'ready'))
const chartDetail = computed(() => {
  if (!props.chart) return undefined
  const { notes, lines } = props.chart
  const words = lines.reduce((n, l) => n + l.words.filter((w) => w.input).length, 0)
  return `${words} palavras e ${notes.length} notas para tocar`
})
</script>

<template>
  <main class="setup">
    <section class="deck">
      <VinylRecord
        class="record"
        :title="chart?.meta.title"
        :artist="chart?.meta.artist"
        :spinning="status.canPlay"
      />

      <h1 class="brand">soundstep</h1>

      <div class="controls">

        <FileSlot
          label="Música"
          accept="audio/*"
          :file-name="audioName"
          :status="audioSlot"
          :detail="audioState === 'loading' ? 'lendo o áudio…' : undefined"
          @file="emit('audioFile', $event)"
        />
        <FileSlot
          label="Chart"
          accept=".json,application/json"
          :file-name="chartName"
          :status="chartSlot"
          :detail="chartDetail"
          @file="emit('chartFile', $event)"
        />

        <ul v-if="status.errors.length" class="errors" aria-live="polite">
          <li v-for="error in status.errors" :key="error">{{ error }}</li>
        </ul>

        <div class="offset">
          <div class="offset-head">
            <strong>Latência</strong>
            <TransportButton variant="quiet" @click="emit('calibrate')">Calibrar</TransportButton>
          </div>
          <Fader
            :model-value="offset"
            :min="-300"
            :max="300"
            unit="ms"
            label="Offset de latência em milissegundos"
            @commit="emit('offsetChange', $event)"
          />
          <p class="dim hint">Puxe para a direita se você costuma apertar depois do som.</p>
        </div>

        <div class="metronome">
          <label class="check">
            <input
              type="checkbox"
              :checked="metronome"
              @change="emit('metronomeChange', ($event.target as HTMLInputElement).checked)"
            />
            Metrônomo
          </label>
          <span v-if="tempoHint" class="dim hint">{{ tempoHint }}</span>
        </div>

        <label class="effects">
          <strong>Efeitos visuais</strong>
          <select
            :value="effects"
            @change="emit('effectsChange', ($event.target as HTMLSelectElement).value as EffectsMode)"
          >
            <option v-for="mode in EFFECTS_MODES" :key="mode" :value="mode">{{ EFFECTS_NAMES[mode] }}</option>
          </select>
        </label>

        <div class="actions">
          <TransportButton icon="play" size="large" :disabled="!status.canPlay" @click="emit('play')">
            Jogar
          </TransportButton>
          <TransportButton variant="quiet" size="large" :disabled="!training.enabled" @click="emit('train')">
            Treinar
          </TransportButton>
          <TransportButton variant="quiet" :disabled="!canEdit" @click="emit('editor')">
            Criar chart
          </TransportButton>
        </div>
        <p v-if="training.hint" class="dim hint">{{ training.hint }}</p>
        <p v-if="!canEdit" class="dim hint">Para criar um chart, escolha a música primeiro.</p>
      </div>
    </section>

    <p class="keys dim">
      Letras: a inicial da palavra destacada. <kbd>1</kbd> a <kbd>7</kbd>: as teclas do piano. <kbd>Esc</kbd> pausa.
    </p>
  </main>
</template>

<style scoped>
.setup {
  min-height: 100%;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 2rem;
  padding: 2rem 1rem;
}
.deck {
  width: min(880px, 100%);
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-areas: 'record brand' 'record controls';
  grid-template-rows: auto auto;
  column-gap: clamp(1.5rem, 5vw, 4rem);
  align-content: center;
}
.record {
  grid-area: record;
  align-self: center;
}
.brand {
  grid-area: brand;
  align-self: end;
}
.controls {
  grid-area: controls;
}
.record {
  --size: min(300px, 34vw);
}
.controls {
  display: grid;
  gap: 0.25rem;
  min-width: 0;
}
.brand {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(2.4rem, 6vw, 3.6rem);
  line-height: 1;
  margin: 0 0 0.75rem;
  color: var(--amber);
  text-shadow: 3px 3px 0 var(--crimson);
}
.errors {
  margin: 0.75rem 0 0;
  padding: 0.75rem 1rem 0.75rem 2rem;
  border-left: 3px solid var(--crimson);
  background: color-mix(in srgb, var(--crimson) 12%, transparent);
  font-size: 0.92rem;
  display: grid;
  gap: 0.25rem;
}
.offset {
  margin-top: 1.25rem;
  display: grid;
  gap: 0.4rem;
}
.offset-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.metronome {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.9rem;
}
.effects {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.9rem;
}
.effects select {
  font: inherit;
  font-weight: 700;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0.35rem 0.6rem;
}
.check {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 700;
  cursor: pointer;
}
.check input {
  accent-color: var(--amber);
  width: 1.05rem;
  height: 1.05rem;
}
.hint {
  margin: 0;
  font-size: 0.88rem;
}
.actions {
  margin-top: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
.keys {
  margin: 0;
  max-width: 62ch;
  text-align: center;
  font-size: 0.92rem;
}
@media (max-width: 680px) {
  .deck {
    grid-template-columns: 1fr;
    grid-template-areas: 'brand' 'record' 'controls';
    justify-items: center;
    row-gap: 1.25rem;
  }
  .brand {
    margin: 0;
  }
  .record {
    --size: min(220px, 60vw);
  }
  .controls {
    width: 100%;
  }
  .actions > * {
    flex: 1;
  }
}
</style>
