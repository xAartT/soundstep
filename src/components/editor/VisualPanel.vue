<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { Draft } from '../../core/editor/types'
import { layerColor } from '../../core/theme'
import type { LayerColor, LayerType, ReactSource, VisualClip, VisualLayer } from '../../core/types'
import { EFFECTS_BEHIND_LANE } from '../../core/visual/backdrop'
import { clipAt, setClipFade, type ClipRef } from '../../core/visual/clips'
import { applyPreset, canAddLayer, layersOf, moveLayer, removeLayer, updateLayer } from '../../core/visual/edit'
import { LAYER_COLORS, LAYER_CONTROLS, LAYER_TYPES, REACT_SOURCES, type LayerControl } from '../../core/visual/format'
import { MAX_FADE_MS } from '../../core/visual/limits'
import { VISUAL_PRESETS } from '../../core/visual/presets'
import { absentHint, beatHint, draftInputs, previewLevels } from '../../core/visual/preview'
import { formatPosition } from '../../core/editor/transport'
import EffectsCanvas from '../game/EffectsCanvas.vue'
import TransportButton from '../ui/TransportButton.vue'
import { LAYER_NAMES } from './visualNames'

const props = defineProps<{
  draft: Draft
  cursorMs: number
  analyser: AnalyserNode | null
  disabled: boolean
  /** Trecho selecionado na timeline. */
  selectedClip: ClipRef | null
}>()

const emit = defineEmits<{
  change: [draft: Draft]
  /** Rascunho provisório enquanto um controle do trecho é arrastado. */
  preview: [draft: Draft]
  addLayer: [type: LayerType]
  addClip: [layer: number]
  removeClip: [ref: ClipRef]
}>()

const FADES = [
  ['fadeInMs', 'Entrada'],
  ['fadeOutMs', 'Saída'],
] as const

const SOURCE_NAMES: Record<ReactSource, string> = {
  none: 'Nada',
  bass: 'Graves',
  mid: 'Médios',
  treble: 'Agudos',
  volume: 'Volume',
  beat: 'Batida',
  hit: 'Acerto',
  miss: 'Erro',
  combo: 'Combo',
}
const COLOR_NAMES: Record<LayerColor, string> = {
  amber: 'Âmbar',
  orange: 'Laranja',
  flame: 'Vermelho',
  crimson: 'Carmim',
  plum: 'Ameixa',
}
const CONTROL_NAMES: Record<LayerControl, string> = {
  intensity: 'Intensidade',
  speed: 'Velocidade',
  scale: 'Escala',
  opacity: 'Opacidade',
  sensitivity: 'Sensibilidade',
}

/** Rascunho com o controle que está sendo arrastado; só vira passo de desfazer ao soltar. */
const dragging = shallowRef<Draft | null>(null)
watch(
  () => props.draft,
  () => (dragging.value = null),
)
const layers = computed(() => layersOf(dragging.value ?? props.draft))
const inputs = computed(() => draftInputs(props.draft))
const newType = ref<LayerType>('particles')
const effects = ref<InstanceType<typeof EffectsCanvas>>()

const controlsOf = (layer: VisualLayer) =>
  LAYER_CONTROLS.filter(
    (c) => !(c === 'speed' && layer.type === 'spectrum') && !(c === 'sensitivity' && layer.reactTo === 'none'),
  )
const valueOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value

function commit(next: Draft) {
  dragging.value = null
  if (next !== props.draft) emit('change', next)
}
function drag(index: number, control: LayerControl, event: Event) {
  dragging.value = updateLayer(props.draft, index, { [control]: Number(valueOf(event)) })
}
function release(index: number, control: LayerControl, event: Event) {
  commit(updateLayer(props.draft, index, { [control]: Number(valueOf(event)) }))
}

/** Trecho selecionado, se for da camada `index`. */
function selectedIn(index: number): VisualClip | undefined {
  const ref = props.selectedClip
  return ref?.layer === index ? clipAt(props.draft, ref) : undefined
}
const withFade = (field: 'fadeInMs' | 'fadeOutMs', event: Event) =>
  setClipFade(props.draft, props.selectedClip!, { [field]: Number(valueOf(event)) })

let raf = 0
function frame() {
  raf = requestAnimationFrame(frame)
  effects.value?.draw({
    t: props.cursorMs,
    tempo: props.draft.tempo,
    miss: 0,
    ...previewLevels(inputs.value, props.cursorMs),
  })
}
onMounted(() => (raf = requestAnimationFrame(frame)))
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <fieldset class="visual" :disabled="disabled">
    <section class="stage">
      <div class="preview">
        <EffectsCanvas ref="effects" class="preview-effects" :layers="layers" :analyser="analyser" />
        <div class="lane" :style="{ '--cover': `${(1 - EFFECTS_BEHIND_LANE) * 100}%` }">
          <span><b>P</b>ista</span>
        </div>
      </div>
      <p class="dim small">Toque a música para ver a reação. A prévia acerta tudo; para ver o erro, use Testar do cursor.</p>
      <div class="presets" role="group" aria-label="Presets">
        <TransportButton
          v-for="preset in VISUAL_PRESETS"
          :key="preset.name"
          type="button"
          variant="quiet"
          @click="commit(applyPreset(draft, preset))"
        >
          {{ preset.name }}
        </TransportButton>
      </div>
      <p class="dim small">Um preset troca todas as camadas. Dá para desfazer.</p>
    </section>

    <section class="layers">
      <div class="add">
        <label>
          <span class="dim">Nova camada</span>
          <select v-model="newType">
            <option v-for="type in LAYER_TYPES" :key="type" :value="type">{{ LAYER_NAMES[type] }}</option>
          </select>
        </label>
        <TransportButton
          type="button"
          variant="quiet"
          :disabled="disabled || !canAddLayer(draft)"
          @click="emit('addLayer', newType)"
        >
          Adicionar
        </TransportButton>
      </div>

      <p v-if="!layers.length" class="dim">Este mapa ainda não tem efeitos. Escolha um preset ou adicione uma camada.</p>
      <p v-else class="dim small">
        A última camada fica na frente. Para escolher quando um efeito aparece, dê duplo clique na faixa dele na timeline.
      </p>

      <article v-for="(layer, i) in layers" :key="i" class="layer">
        <header>
          <h3>{{ i + 1 }}. {{ LAYER_NAMES[layer.type] }}</h3>
          <button type="button" :disabled="i === 0" @click="commit(moveLayer(draft, i, i - 1))">Para trás</button>
          <button type="button" :disabled="i === layers.length - 1" @click="commit(moveLayer(draft, i, i + 1))">
            Para a frente
          </button>
          <button type="button" @click="commit(removeLayer(draft, i))">Remover</button>
        </header>
        <div class="choices">
          <label>
            <span class="dim">Reage a</span>
            <select
              :value="layer.reactTo"
              @change="commit(updateLayer(draft, i, { reactTo: valueOf($event) as ReactSource }))"
            >
              <option v-for="source in REACT_SOURCES" :key="source" :value="source">{{ SOURCE_NAMES[source] }}</option>
            </select>
          </label>
          <div class="colors" role="radiogroup" aria-label="Cor">
            <button
              v-for="color in LAYER_COLORS"
              :key="color"
              type="button"
              role="radio"
              class="swatch"
              :aria-checked="layer.color === color"
              :aria-label="COLOR_NAMES[color]"
              :title="COLOR_NAMES[color]"
              :style="{ background: layerColor(color) }"
              @click="commit(updateLayer(draft, i, { color }))"
            />
          </div>
        </div>
        <p v-if="absentHint(layer, cursorMs)" class="dim small">{{ absentHint(layer, cursorMs) }}</p>
        <p v-if="beatHint(layer, draft.tempo)" class="hint">{{ beatHint(layer, draft.tempo) }}</p>
        <div class="controls">
          <label v-for="control in controlsOf(layer)" :key="control">
            <span>{{ CONTROL_NAMES[control] }} <b>{{ layer[control] }}</b></span>
            <input
              type="range"
              min="0"
              max="100"
              :value="layer[control]"
              @input="drag(i, control, $event)"
              @change="release(i, control, $event)"
            />
          </label>
        </div>
        <div v-if="selectedIn(i)" class="clip">
          <header>
            <strong>
              Trecho de {{ formatPosition(selectedIn(i)!.startMs) }} a {{ formatPosition(selectedIn(i)!.endMs) }}
            </strong>
            <button type="button" @click="emit('removeClip', selectedClip!)">Apagar trecho</button>
          </header>
          <div class="controls">
            <label v-for="[field, name] in FADES" :key="field">
              <span>{{ name }} <b>{{ selectedIn(i)![field] }} ms</b></span>
              <input
                type="range"
                min="0"
                :max="MAX_FADE_MS"
                step="50"
                :value="selectedIn(i)![field]"
                @input="emit('preview', withFade(field, $event))"
                @change="emit('change', withFade(field, $event))"
              />
            </label>
          </div>
        </div>
        <TransportButton type="button" variant="quiet" class="add-clip" @click="emit('addClip', i)">
          Criar trecho no cursor
        </TransportButton>
      </article>
    </section>
  </fieldset>
</template>

<style scoped>
.visual {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(280px, 1fr) minmax(320px, 1.2fr);
  gap: 0.8rem;
  align-items: start;
}
.visual:disabled {
  opacity: 0.5;
}
.stage,
.layers {
  min-width: 0;
  display: grid;
  gap: 0.6rem;
  padding: 1rem;
  border-radius: 12px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
}
.stage {
  position: sticky;
  top: 1rem;
}
.visual p {
  margin: 0;
}
.preview {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg);
}
.preview-effects {
  position: absolute;
  inset: 0;
}
.lane {
  position: absolute;
  inset: 22% 12%;
  display: grid;
  place-content: center;
  border-radius: 8px;
  background: color-mix(in srgb, var(--surface) var(--cover), transparent);
  box-shadow: inset 0 0 0 1px var(--line);
  font-weight: 700;
  font-size: 1.4rem;
}
.lane b {
  color: var(--amber);
}
.presets,
.add,
.choices,
.layer header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.add {
  align-items: end;
}
.add label,
.choices label {
  display: grid;
  gap: 0.15rem;
  font-size: 0.85rem;
}
select {
  font: inherit;
  font-weight: 700;
  color: var(--text);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0.4rem 0.6rem;
}
.layer {
  display: grid;
  gap: 0.6rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--line);
}
.clip {
  display: grid;
  gap: 0.5rem;
  padding: 0.7rem 0.8rem;
  border-radius: 8px;
  background: var(--bg);
}
.clip strong {
  margin-right: auto;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}
.add-clip {
  justify-self: start;
  font-size: 0.9rem;
}
.layer h3 {
  margin: 0 auto 0 0;
  font-size: 1rem;
}
.layer header button {
  border: 0;
  background: transparent;
  color: var(--dim);
  font-size: 0.9rem;
  font-weight: 700;
  padding: 0.3rem 0.4rem;
  border-radius: 6px;
  cursor: pointer;
}
.layer header button:hover:not(:disabled) {
  color: var(--text);
}
.layer header button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.choices {
  gap: 1.25rem;
  align-items: end;
}
.colors {
  display: flex;
  gap: 0.45rem;
  padding-bottom: 0.3rem;
}
.swatch {
  width: 1.7rem;
  height: 1.7rem;
  padding: 0;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
}
.swatch[aria-checked='true'] {
  box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--text);
}
.controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.5rem 1rem;
}
.controls label {
  display: grid;
  font-size: 0.85rem;
}
.controls b {
  font-variant-numeric: tabular-nums;
  color: var(--amber);
}
.controls input {
  width: 100%;
  accent-color: var(--amber);
}
.hint {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--amber);
}
.small {
  font-size: 0.9rem;
}
@media (max-width: 900px) {
  .visual {
    grid-template-columns: minmax(0, 1fr);
  }
  .stage {
    position: static;
  }
}
</style>
