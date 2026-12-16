import type { StorageLike } from '../offset'
import type { Visual, VisualLayer } from '../types'

export const EFFECTS_STORAGE_KEY = 'soundstep.effects'

export const EFFECTS_MODES = ['full', 'reduced', 'off'] as const
export type EffectsMode = (typeof EFFECTS_MODES)[number]

export function loadEffects(storage: StorageLike, prefersReducedMotion: boolean): EffectsMode {
  let raw: string | null = null
  try {
    raw = storage.getItem(EFFECTS_STORAGE_KEY)
  } catch {
    // Armazenamento indisponível: vale o padrão.
  }
  return EFFECTS_MODES.find((m) => m === raw) ?? (prefersReducedMotion ? 'reduced' : 'full')
}

export function saveEffects(storage: StorageLike, mode: EffectsMode): void {
  try {
    storage.setItem(EFFECTS_STORAGE_KEY, mode)
  } catch {
    // Armazenamento indisponível: a escolha vale só nesta sessão.
  }
}

/** Camadas que a partida desenha no modo escolhido pelo jogador. */
export function layersForMode(visual: Visual | undefined, mode: EffectsMode): VisualLayer[] {
  if (!visual || mode === 'off') return []
  if (mode === 'full') return visual.layers
  return visual.layers
    .filter((l) => l.type === 'gradient' || l.type === 'particles')
    .map((l) => ({ ...l, reactTo: 'none', speed: l.speed / 2, opacity: l.opacity / 2 }))
}
