import type { VisualLayer } from '../types'

export function layer(change: Partial<VisualLayer> = {}): VisualLayer {
  return {
    type: 'particles',
    reactTo: 'bass',
    color: 'amber',
    intensity: 60,
    speed: 50,
    scale: 40,
    opacity: 80,
    sensitivity: 50,
    ...change,
  }
}
