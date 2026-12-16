<script setup lang="ts">
import { ref } from 'vue'
import { layerColor } from '../../core/theme'
import type { ReactSource, Tempo, VisualLayer } from '../../core/types'
import { FlashLimiter } from '../../core/visual/flash'
import { bandLevel, beatLevel, layerEnergy, presenceAt, volumeLevel } from '../../core/visual/reaction'
import { gradientAt, lightAt, particlesAt, spectrumBars } from '../../core/visual/scene'

export interface EffectsFrame {
  /** Tempo de jogo, o mesmo da pista. */
  t: number
  tempo?: Tempo | null
  hit: number
  miss: number
  combo: number
}

const props = defineProps<{
  layers: VisualLayer[]
  analyser: AnalyserNode | null
}>()

/** Altura máxima das barras do espectro, em fração da tela. */
const SPECTRUM_HEIGHT = 0.6

const canvas = ref<HTMLCanvasElement>()
const limiter = new FlashLimiter()
let bins = new Uint8Array(0)
let samples = new Float32Array(0)
let failed = false

function readAudio() {
  const { analyser } = props
  if (!analyser) return
  if (bins.length !== analyser.frequencyBinCount) {
    bins = new Uint8Array(analyser.frequencyBinCount)
    samples = new Float32Array(analyser.fftSize)
  }
  analyser.getByteFrequencyData(bins)
  analyser.getFloatTimeDomainData(samples)
}

function levelOf(source: ReactSource, frame: EffectsFrame): number {
  switch (source) {
    case 'none':
      return 0
    case 'bass':
    case 'mid':
    case 'treble':
      return bins.length ? bandLevel(bins, props.analyser!.context.sampleRate, source) : 0
    case 'volume':
      return volumeLevel(samples)
    case 'beat':
      return beatLevel(frame.tempo ?? undefined, frame.t)
    default:
      return frame[source]
  }
}

/** Gradiente e luz cobrem áreas grandes e passam pelo limite de flashes. */
const coversScreen = (layer: VisualLayer) => layer.type === 'gradient' || layer.type === 'light'

function limitedEnergies(frame: EffectsFrame): number[] {
  const energies = props.layers.map((l) => layerEnergy(l, levelOf(l.reactTo, frame)) * presenceAt(l, frame.t))
  const allowed = limiter.limit(
    energies.map((e, i) => (coversScreen(props.layers[i]!) ? e : 0)),
    performance.now(),
  )
  return energies.map((e, i) => (coversScreen(props.layers[i]!) ? allowed[i]! : e))
}

function paintLayer(g: CanvasRenderingContext2D, layer: VisualLayer, energy: number, t: number, w: number, h: number) {
  const color = layerColor(layer.color)
  const clear = `${color}00`
  g.fillStyle = color
  switch (layer.type) {
    case 'gradient': {
      const { height, alpha } = gradientAt(layer, energy, t)
      const top = h * (1 - height)
      const fill = g.createLinearGradient(0, h, 0, top)
      fill.addColorStop(0, color)
      fill.addColorStop(1, clear)
      g.globalAlpha = alpha
      g.fillStyle = fill
      g.fillRect(0, top, w, h - top)
      break
    }
    case 'light': {
      const { x, y, radius, alpha } = lightAt(layer, energy, t)
      const r = radius * Math.max(w, h)
      const fill = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r)
      fill.addColorStop(0, color)
      fill.addColorStop(1, clear)
      g.globalAlpha = alpha
      g.fillStyle = fill
      g.fillRect(0, 0, w, h)
      break
    }
    case 'particles': {
      const unit = Math.min(w, h)
      for (const p of particlesAt(layer, energy, t)) {
        g.globalAlpha = p.alpha
        g.beginPath()
        g.arc(p.x * w, p.y * h, p.size * unit, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'spectrum': {
      if (!bins.length) return
      const bars = spectrumBars(bins, props.analyser!.context.sampleRate, energy)
      const slot = w / bars.length
      const width = slot * (0.2 + (0.75 * layer.scale) / 100)
      g.globalAlpha = layer.opacity / 100
      bars.forEach((bar, i) => {
        const height = bar * h * SPECTRUM_HEIGHT
        g.fillRect(i * slot + (slot - width) / 2, h - height, width, height)
      })
    }
  }
}

/** Desenha um quadro. Uma falha desliga os efeitos, sem interromper quem chama. */
function draw(frame: EffectsFrame) {
  const el = canvas.value
  if (failed || !el) return
  try {
    const g = el.getContext('2d')
    if (!g) return
    // Um pixel por pixel CSS basta para formas difusas e poupa a placa de vídeo.
    const w = el.clientWidth
    const h = el.clientHeight
    if (el.width !== w || el.height !== h) {
      el.width = w
      el.height = h
    }
    g.clearRect(0, 0, w, h)
    readAudio()
    const energies = limitedEnergies(frame)
    props.layers.forEach((layer, i) => paintLayer(g, layer, energies[i]!, frame.t, w, h))
    g.globalAlpha = 1
  } catch (error) {
    failed = true
    console.warn('Efeitos visuais desligados:', error)
    el.hidden = true
  }
}

defineExpose({ draw })
</script>

<template>
  <canvas ref="canvas" class="effects" aria-hidden="true" />
</template>

<style scoped>
.effects {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.effects[hidden] {
  display: none;
}
</style>
