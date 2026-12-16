import type { LayerColor, LayerType, ReactSource, VisualLayer } from '../types'

export interface VisualPreset {
  name: string
  layers: VisualLayer[]
}

const layer = (
  type: LayerType,
  color: LayerColor,
  reactTo: ReactSource,
  controls: Omit<VisualLayer, 'type' | 'color' | 'reactTo'>,
): VisualLayer => ({ type, reactTo, color, ...controls })

export const VISUAL_PRESETS: readonly VisualPreset[] = [
  {
    name: 'Brasa',
    layers: [
      layer('gradient', 'flame', 'volume', { intensity: 60, speed: 30, scale: 60, opacity: 70, sensitivity: 50 }),
      layer('particles', 'amber', 'bass', { intensity: 60, speed: 50, scale: 40, opacity: 80, sensitivity: 60 }),
    ],
  },
  {
    name: 'Pulso',
    layers: [
      layer('gradient', 'plum', 'none', { intensity: 50, speed: 20, scale: 80, opacity: 70, sensitivity: 50 }),
      layer('light', 'crimson', 'beat', { intensity: 70, speed: 20, scale: 60, opacity: 80, sensitivity: 50 }),
    ],
  },
  {
    name: 'Espectro',
    layers: [
      layer('gradient', 'plum', 'volume', { intensity: 50, speed: 30, scale: 50, opacity: 60, sensitivity: 50 }),
      layer('spectrum', 'orange', 'none', { intensity: 80, speed: 50, scale: 60, opacity: 90, sensitivity: 50 }),
    ],
  },
  {
    name: 'Palco',
    layers: [
      layer('gradient', 'crimson', 'combo', { intensity: 70, speed: 30, scale: 70, opacity: 70, sensitivity: 50 }),
      layer('particles', 'orange', 'treble', { intensity: 50, speed: 60, scale: 30, opacity: 80, sensitivity: 60 }),
      layer('light', 'amber', 'hit', { intensity: 60, speed: 0, scale: 50, opacity: 70, sensitivity: 50 }),
    ],
  },
]
