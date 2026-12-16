import type { VisualLayer } from '../types'

export const MAX_LAYERS = 16
/** Camadas que podem estar ativas no mesmo instante. */
export const MAX_ACTIVE_LAYERS = 6
export const MIN_CLIP_MS = 100
export const MAX_FADE_MS = 5000

/** Primeiro instante com camadas demais ao mesmo tempo, ou null. Camada sem trechos conta sempre. */
export function overloadedAt(layers: VisualLayer[]): number | null {
  const starts = layers.flatMap((l) => l.clips?.map((c) => c.startMs) ?? [])
  // O total de camadas ativas só aumenta em 0 ou no início de um trecho.
  for (const t of [0, ...starts].sort((a, b) => a - b)) {
    const active = layers.filter((l) => !l.clips?.length || l.clips.some((c) => t >= c.startMs && t < c.endMs))
    if (active.length > MAX_ACTIVE_LAYERS) return t
  }
  return null
}
