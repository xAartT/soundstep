import type { ChartError, LayerColor, LayerType, ReactSource, Visual, VisualLayer } from '../types'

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
export const MAX_LAYERS = 6

type Obj = Record<string, unknown>
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

const CHOICES = [
  ['type', LAYER_TYPES],
  ['reactTo', REACT_SOURCES],
  ['color', LAYER_COLORS],
] as const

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
    return { type, reactTo, color, intensity, speed, scale, opacity, sensitivity }
  })
  if (errors.length > 0) return { visual: null, errors }
  return { visual: { layers: layers as VisualLayer[] }, errors: [] }
}
