import type { Draft } from '../editor/types'
import type { VisualLayer } from '../types'
import { MAX_LAYERS } from './format'
import type { VisualPreset } from './presets'

const NEW_LAYER: Omit<VisualLayer, 'type'> = {
  reactTo: 'volume',
  color: 'amber',
  intensity: 50,
  speed: 50,
  scale: 50,
  opacity: 80,
  sensitivity: 50,
}

export const layersOf = (draft: Draft): VisualLayer[] => draft.visual?.layers ?? []
const withLayers = (draft: Draft, layers: VisualLayer[]): Draft => ({ ...draft, visual: { layers } })

export function applyPreset(draft: Draft, preset: VisualPreset): Draft {
  return withLayers(
    draft,
    preset.layers.map((l) => ({ ...l })),
  )
}

export function canAddLayer(draft: Draft): boolean {
  return layersOf(draft).length < MAX_LAYERS
}

export function addLayer(draft: Draft, type: VisualLayer['type']): Draft {
  if (!canAddLayer(draft)) return draft
  return withLayers(draft, [...layersOf(draft), { type, ...NEW_LAYER }])
}

export function removeLayer(draft: Draft, index: number): Draft {
  return withLayers(
    draft,
    layersOf(draft).filter((_, i) => i !== index),
  )
}

/** Leva a camada `from` para a posição `to`. */
export function moveLayer(draft: Draft, from: number, to: number): Draft {
  const layers = [...layersOf(draft)]
  const [moved] = layers.splice(from, 1)
  if (!moved) return draft
  layers.splice(to, 0, moved)
  return withLayers(draft, layers)
}

/** Ajusta uma camada; devolve o mesmo rascunho se nada muda. */
export function updateLayer(draft: Draft, index: number, change: Partial<VisualLayer>): Draft {
  const target = layersOf(draft)[index]
  if (!target) return draft
  const next = { ...target, ...change }
  if ((Object.keys(next) as (keyof VisualLayer)[]).every((k) => next[k] === target[k])) return draft
  return withLayers(
    draft,
    layersOf(draft).map((l, i) => (i === index ? next : l)),
  )
}
