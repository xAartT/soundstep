<script setup lang="ts">
import { computed } from 'vue'
import {
  EMPTY_SECTION_HINT,
  setRangeFrom,
  setRangeTo,
  TRAINING_SPEEDS,
  trainingLines,
  trainingSection,
  type LineRange,
} from '../../core/training'
import type { Chart } from '../../core/types'
import TransportButton from '../ui/TransportButton.vue'

const props = defineProps<{
  chart: Chart
  durationMs: number
  range: LineRange
  speed: number
}>()

const emit = defineEmits<{
  range: [range: LineRange]
  speed: [speed: number]
  start: []
  back: []
}>()

const lines = computed(() => trainingLines(props.chart))
const section = computed(() => trainingSection(props.chart, props.range, props.durationMs))
const inRange = (i: number) => i >= props.range.from && i <= props.range.to

const selectValue = (event: Event) => Number((event.target as HTMLSelectElement).value)
const percent = (speed: number) => `${Math.round(speed * 100)}%`
</script>

<template>
  <main class="training">
    <header class="head">
      <h1>Treino</h1>
      <p v-if="chart.meta.title" class="dim">{{ chart.meta.title }}</p>
    </header>

    <section class="pick">
      <label class="field">
        <span>Da linha</span>
        <select :value="range.from" @change="emit('range', setRangeFrom(range, selectValue($event)))">
          <option v-for="(line, i) in lines" :key="i" :value="i">{{ line.number }}. {{ line.text }}</option>
        </select>
      </label>
      <label class="field">
        <span>Até a linha</span>
        <select :value="range.to" @change="emit('range', setRangeTo(range, selectValue($event)))">
          <option v-for="(line, i) in lines" :key="i" :value="i">{{ line.number }}. {{ line.text }}</option>
        </select>
      </label>

      <div class="field" role="radiogroup" aria-label="Velocidade">
        <span>Velocidade</span>
        <div class="speeds">
          <button
            v-for="s in TRAINING_SPEEDS"
            :key="s"
            type="button"
            role="radio"
            :aria-checked="s === speed"
            :class="{ on: s === speed }"
            @click="emit('speed', s)"
          >
            {{ percent(s) }}
          </button>
        </div>
      </div>
    </section>

    <ol class="lines" aria-label="Linhas da letra">
      <li v-for="(line, i) in lines" :key="i" :class="{ chosen: inRange(i) }">
        <span class="n">{{ line.number }}</span>
        <span class="text">{{ line.text }}</span>
        <span class="time dim">{{ line.start }}</span>
      </li>
    </ol>

    <div class="actions">
      <TransportButton icon="play" size="large" :disabled="!section" @click="emit('start')">Começar</TransportButton>
      <TransportButton variant="quiet" size="large" @click="emit('back')">Voltar</TransportButton>
      <span v-if="!section" class="hint dim">{{ EMPTY_SECTION_HINT }}</span>
    </div>
    <p class="dim hint">O trecho repete até você sair. Mais devagar, a música fica mais grave.</p>
  </main>
</template>

<style scoped>
.training {
  height: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 1.5rem 1rem;
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto auto;
  gap: 1rem;
}
.head {
  display: flex;
  align-items: baseline;
  gap: 1rem;
  flex-wrap: wrap;
}
h1 {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(2rem, 5vw, 2.8rem);
  line-height: 1;
  color: var(--amber);
  text-shadow: 3px 3px 0 var(--crimson);
}
.head p {
  margin: 0;
  font-weight: 700;
}
.pick {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 0.75rem 1rem;
}
.field {
  display: grid;
  gap: 0.35rem;
  min-width: 0;
}
.field > span {
  font-weight: 700;
  color: var(--dim);
}
select {
  font: inherit;
  font-weight: 700;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0.5rem 0.6rem;
  min-width: 0;
}
.speeds {
  display: flex;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
}
.speeds button {
  flex: 1;
  font: inherit;
  font-weight: 700;
  padding: 0.5rem 0;
  border: 0;
  background: var(--surface);
  color: var(--dim);
  cursor: pointer;
}
.speeds button + button {
  border-left: 1px solid var(--line);
}
.speeds button.on {
  background: var(--amber);
  color: var(--bg);
}
.lines {
  margin: 0;
  padding: 0.35rem;
  list-style: none;
  overflow-y: auto;
  border-radius: 12px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
}
.lines li {
  display: grid;
  grid-template-columns: 2.2rem 1fr auto;
  gap: 0.75rem;
  align-items: baseline;
  padding: 0.45rem 0.6rem;
  border-radius: 8px;
  color: var(--dim);
}
.lines li.chosen {
  color: var(--text);
  background: color-mix(in srgb, var(--amber) 14%, transparent);
}
.lines .n {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.lines li.chosen .n {
  color: var(--amber);
}
.time {
  font-variant-numeric: tabular-nums;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
.hint {
  margin: 0;
  font-size: 0.9rem;
}
</style>
