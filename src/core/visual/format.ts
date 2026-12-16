import type { ChartError, LayerColor, LayerType, ReactSource, Visual, VisualClip, VisualLayer } from '../types'
import { MAX_ACTIVE_LAYERS, MAX_FADE_MS, MAX_LAYERS, MIN_CLIP_MS, overloadedAt } from './limits'

export const LAYER_TYPES: readonly LayerType[] = ['gradient', 'spectrum', 'particles', 'light']
export const REACT_SOURCES: readonly ReactSource[] = [
  'none',
  'bass',
  'mid',
  'treble',
  'volume',
  'beat',
  'hit',
  'miss',
  'combo',
]
export const LAYER_COLORS: readonly LayerColor[] = ['amber', 'orange', 'flame', 'crimson', 'plum']
export const LAYER_CONTROLS = ['intensity', 'speed', 'scale', 'opacity', 'sensitivity'] as const
export type LayerControl = (typeof LAYER_CONTROLS)[number]

type Obj = Record<string, unknown>
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

const CHOICES = [
  ['type', LAYER_TYPES],
  ['reactTo', REACT_SOURCES],
  ['color', LAYER_COLORS],
] as const

const isNumberIn = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi

/** Lê os trechos de uma camada, acumulando os erros em `errors`. */
function parseClips(raw: unknown, path: string, errors: ChartError[]): VisualClip[] {
  if (!Array.isArray(raw)) {
    errors.push({ path, message: 'deve ser uma lista' })
    return []
  }
  let previousEnd = 0
  return raw.map((clip: unknown, i) => {
    const at = `${path}[${i}]`
    if (!isObject(clip)) {
      errors.push({ path: at, message: 'deve ser um objeto' })
      return { startMs: 0, endMs: 0, fadeInMs: 0, fadeOutMs: 0 }
    }
    const { startMs, endMs, fadeInMs, fadeOutMs } = clip as unknown as VisualClip
    const startOk = isNumberIn(startMs, 0, Infinity)
    if (!startOk) errors.push({ path: `${at}.startMs`, message: 'deve ser um número maior ou igual a 0 (ms)' })
    const endOk = isNumberIn(endMs, startOk ? startMs + MIN_CLIP_MS : 0, Infinity)
    if (!endOk) errors.push({ path: `${at}.endMs`, message: `deve ser ao menos ${MIN_CLIP_MS} ms maior que startMs` })
    for (const [field, value] of Object.entries({ fadeInMs, fadeOutMs })) {
      if (!isNumberIn(value, 0, MAX_FADE_MS)) {
        errors.push({ path: `${at}.${field}`, message: `deve ser um número de 0 a ${MAX_FADE_MS} (ms)` })
      }
    }
    if (startOk && startMs < previousEnd) {
      errors.push({ path: at, message: 'deve começar depois do fim do trecho anterior' })
    }
    if (endOk) previousEnd = Math.max(previousEnd, endMs)
    return { startMs, endMs, fadeInMs, fadeOutMs }
  })
}

/** Lê o campo `visual` do chart; `visual` é null quando há erros. */
export function parseVisual(raw: unknown): { visual: Visual | null; errors: ChartError[] } {
  if (!isObject(raw)) return { visual: null, errors: [{ path: 'visual', message: 'deve ser um objeto com layers' }] }
  if (!Array.isArray(raw.layers)) {
    return { visual: null, errors: [{ path: 'visual.layers', message: 'obrigatório e deve ser uma lista' }] }
  }
  const errors: ChartError[] = []
  if (raw.layers.length > MAX_LAYERS) {
    errors.push({ path: 'visual.layers', message: `deve ter no máximo ${MAX_LAYERS} camadas` })
  }
  const layers = raw.layers.map((layer: unknown, i) => {
    const path = `visual.layers[${i}]`
    if (!isObject(layer)) {
      errors.push({ path, message: 'deve ser um objeto' })
      return null
    }
    for (const [field, options] of CHOICES) {
      if (!(options as readonly unknown[]).includes(layer[field])) {
        errors.push({ path: `${path}.${field}`, message: `deve ser um destes: ${options.join(', ')}` })
      }
    }
    for (const field of LAYER_CONTROLS) {
      const value = layer[field]
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100) {
        errors.push({ path: `${path}.${field}`, message: 'deve ser um inteiro de 0 a 100' })
      }
    }
    const { type, reactTo, color, intensity, speed, scale, opacity, sensitivity } = layer as unknown as VisualLayer
    const clips = layer.clips === undefined ? [] : parseClips(layer.clips, `${path}.clips`, errors)
    const controls = { type, reactTo, color, intensity, speed, scale, opacity, sensitivity }
    return clips.length > 0 ? { ...controls, clips } : controls
  })
  if (errors.length === 0) {
    const at = overloadedAt(layers as VisualLayer[])
    if (at !== null) {
      errors.push({ path: 'visual.layers', message: `no máximo ${MAX_ACTIVE_LAYERS} camadas ao mesmo tempo (passa disso em ${at} ms)` })
    }
  }
  if (errors.length > 0) return { visual: null, errors }
  return { visual: { layers: layers as VisualLayer[] }, errors: [] }
}
