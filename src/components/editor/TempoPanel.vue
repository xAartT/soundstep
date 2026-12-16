<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Division, GridSettings, Layer } from '../../core/editor/types'
import { parseTempoForm, tapTempo, type TempoField } from '../../core/tempo'
import type { Tempo } from '../../core/types'

const props = defineProps<{
  tempo: Tempo | null
  grid: GridSettings
  metronome: boolean
  cursorMs: number
  disabled: boolean
}>()

const emit = defineEmits<{
  tempo: [tempo: Tempo | null]
  grid: [grid: GridSettings]
  metronome: [on: boolean]
  quantize: [layer: Layer]
}>()

const DIVISIONS: Division[] = ['1/4', '1/8', '1/16', '1/8T']

function fieldsFrom(t: Tempo | null): Record<TempoField, string> {
  return {
    bpm: t ? String(t.bpm) : '',
    firstBeatMs: t ? String(t.firstBeatMs) : '0',
    beatsPerBar: t ? String(t.beatsPerBar) : '4',
    beatUnit: t ? String(t.beatUnit) : '4',
  }
}

const form = ref(fieldsFrom(props.tempo))
const errors = ref<Partial<Record<TempoField, string>>>({})
watch(
  () => props.tempo,
  (t) => {
    // Sincroniza quando o tempo muda por fora (desfazer, importar); preserva o que está sendo digitado se for equivalente.
    const parsed = parseTempoForm(form.value)
    const same = parsed.ok && JSON.stringify(parsed.tempo) === JSON.stringify(t)
    if (!same) {
      form.value = fieldsFrom(t)
      errors.value = {}
    }
  },
)

function apply() {
  const result = parseTempoForm(form.value)
  if (!result.ok) {
    errors.value = result.errors
    return
  }
  errors.value = {}
  if (JSON.stringify(result.tempo) !== JSON.stringify(props.tempo)) emit('tempo', result.tempo)
}

function useCursor() {
  form.value.firstBeatMs = String(Math.round(props.cursorMs))
  apply()
}

let taps: number[] = []
const tapCount = ref(0)
function tap() {
  const now = performance.now()
  taps = [...taps, now].filter((t) => now - t < 20000)
  const bpm = tapTempo(taps)
  const last = taps[taps.length - 2]
  tapCount.value = last !== undefined && now - last > 2000 ? 1 : tapCount.value + 1
  if (bpm !== null) {
    form.value.bpm = String(bpm)
    apply()
  }
}

function setGrid(change: Partial<GridSettings>) {
  emit('grid', { ...props.grid, ...change })
}
</script>

<template>
  <section class="tempo" :class="{ off: !tempo }" aria-label="Tempo e grade">
    <div class="group">
      <label class="field">
        <span>BPM</span>
        <input
          v-model="form.bpm"
          type="text"
          inputmode="decimal"
          placeholder="sem"
          :aria-invalid="!!errors.bpm"
          :disabled="disabled"
          @change="apply"
        />
      </label>
      <button type="button" class="small" :disabled="disabled" title="Toque no ritmo da música (4 ou mais vezes)" @click="tap">
        Tap{{ tapCount > 0 && tapCount < 4 ? ` ${tapCount}/4` : '' }}
      </button>
    </div>

    <div class="group">
      <label class="field">
        <span>Compasso 1 em</span>
        <input
          v-model="form.firstBeatMs"
          type="text"
          inputmode="numeric"
          class="ms"
          :aria-invalid="!!errors.firstBeatMs"
          :disabled="disabled"
          @change="apply"
        />
        <span class="unit">ms</span>
      </label>
      <button type="button" class="small" :disabled="disabled" @click="useCursor">Usar cursor</button>
    </div>

    <label class="field">
      <span>Fórmula</span>
      <input
        v-model="form.beatsPerBar"
        type="text"
        inputmode="numeric"
        class="num"
        aria-label="Tempos por compasso"
        :aria-invalid="!!errors.beatsPerBar"
        :disabled="disabled"
        @change="apply"
      />
      <span class="unit">/</span>
      <select v-model="form.beatUnit" aria-label="Figura do tempo" :disabled="disabled" @change="apply">
        <option v-for="u in ['2', '4', '8', '16']" :key="u" :value="u">{{ u }}</option>
      </select>
    </label>

    <template v-if="tempo">
      <span class="sep" aria-hidden="true" />
      <label class="field">
        <span>Grade</span>
        <select
          :value="grid.division"
          :disabled="disabled"
          @change="setGrid({ division: ($event.target as HTMLSelectElement).value as Division })"
        >
          <option v-for="d in DIVISIONS" :key="d" :value="d">{{ d === '1/8T' ? '1/8 tercina' : d }}</option>
        </select>
      </label>
      <label class="check">
        <input type="checkbox" :checked="grid.snapNotes" :disabled="disabled" @change="setGrid({ snapNotes: !grid.snapNotes })" />
        Encaixar notas
      </label>
      <label class="check">
        <input type="checkbox" :checked="grid.snapVocal" :disabled="disabled" @change="setGrid({ snapVocal: !grid.snapVocal })" />
        Encaixar voz
      </label>
      <label class="check">
        <input
          type="checkbox"
          :checked="grid.snapVisual ?? true"
          :disabled="disabled"
          @change="setGrid({ snapVisual: !(grid.snapVisual ?? true) })"
        />
        Encaixar visual
      </label>
      <label class="check">
        <input type="checkbox" :checked="metronome" @change="emit('metronome', !metronome)" />
        Metrônomo
      </label>
      <span class="sep" aria-hidden="true" />
      <span class="dim label">Encaixar na grade:</span>
      <button type="button" class="small" :disabled="disabled" @click="emit('quantize', 'notes')">Notas</button>
      <button type="button" class="small" :disabled="disabled" @click="emit('quantize', 'vocal')">Voz</button>
    </template>
    <span v-else class="dim hint">Informe o BPM para ligar a grade, o encaixe e o metrônomo.</span>

    <ul v-if="Object.keys(errors).length" class="errors">
      <li v-if="errors.bpm">BPM {{ errors.bpm }}.</li>
      <li v-if="errors.firstBeatMs">Compasso 1 {{ errors.firstBeatMs }}.</li>
      <li v-if="errors.beatsPerBar">Tempos por compasso: {{ errors.beatsPerBar }}.</li>
      <li v-if="errors.beatUnit">Figura do tempo {{ errors.beatUnit }}.</li>
    </ul>
  </section>
</template>

<style scoped>
.tempo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.9rem;
  padding: 0.55rem 0.8rem;
  border-radius: 12px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
  font-size: 0.88rem;
}
.group,
.field,
.check {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.field > span:first-child,
.label {
  font-weight: 700;
  color: var(--dim);
}
.check {
  font-weight: 700;
}
input[type='text'],
select {
  font: inherit;
  font-weight: 700;
  color: var(--text);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 0.25rem 0.45rem;
  width: 4.6rem;
}
input.ms {
  width: 5.4rem;
}
input.num {
  width: 2.6rem;
  text-align: center;
}
select {
  width: auto;
}
input[aria-invalid='true'] {
  border-color: var(--crimson);
  box-shadow: 0 0 0 1px var(--crimson);
}
.check input {
  accent-color: var(--amber);
}
.unit {
  color: var(--dim);
}
.small {
  border: 0;
  border-radius: 6px;
  padding: 0.3rem 0.6rem;
  font-weight: 700;
  background: var(--bg);
  color: var(--text);
  box-shadow: inset 0 0 0 1px var(--line);
  cursor: pointer;
}
.small:disabled,
input:disabled,
select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.sep {
  width: 1px;
  align-self: stretch;
  background: var(--line);
}
.hint {
  font-size: 0.85rem;
}
.errors {
  flex-basis: 100%;
  margin: 0;
  padding: 0.4rem 0.6rem 0.4rem 1.4rem;
  border-left: 3px solid var(--crimson);
  background: color-mix(in srgb, var(--crimson) 12%, transparent);
}
</style>
