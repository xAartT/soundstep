import type { VisualLayer } from '../types'

/** Posições, raios e alturas em fração da tela (0–1, y = 0 no topo). */
export interface Particle {
  x: number
  y: number
  size: number
  alpha: number
}

const MAX_PARTICLES = 120
/** Quantas das últimas partículas surgem aos poucos, para a quantidade não mudar aos saltos. */
const PARTICLE_FADE = 12
export const SPECTRUM_BARS = 48
const SPECTRUM_HZ = [40, 16000] as const

/** Segundos de animação: a velocidade 50 é a normal, 100 o dobro e 0 parada. */
const animationSec = (layer: VisualLayer, tMs: number) => (tMs * layer.speed) / 50 / 1000

/** Número fixo em [0, 1) para a partícula `i`; `salt` separa os usos. */
function seeded(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}
const fraction = (v: number) => v - Math.floor(v)

export function particlesAt(layer: VisualLayer, energy: number, tMs: number): Particle[] {
  const s = animationSec(layer, tMs)
  const amount = Math.min(1, energy) * MAX_PARTICLES
  const opacity = layer.opacity / 100
  return Array.from({ length: Math.ceil(amount) }, (_, i) => {
    const life = fraction(seeded(i, 1) + s * (0.06 + 0.1 * seeded(i, 2)))
    const entering = Math.min(1, (amount - i) / PARTICLE_FADE)
    return {
      x: seeded(i, 3) + 0.02 * Math.sin(s * (0.4 + seeded(i, 4)) + i),
      y: 1.05 - 1.1 * life,
      size: (0.002 + (0.018 * layer.scale) / 100) * (0.5 + seeded(i, 5)),
      alpha: opacity * (0.4 + 0.6 * energy) * entering * (1 - life),
    }
  })
}

export function gradientAt(layer: VisualLayer, energy: number, tMs: number): { height: number; alpha: number } {
  const wave = Math.sin(animationSec(layer, tMs) * 0.8)
  return { height: (layer.scale / 100) * (0.85 + 0.15 * wave), alpha: (layer.opacity / 100) * energy }
}

export function lightAt(
  layer: VisualLayer,
  energy: number,
  tMs: number,
): { x: number; y: number; radius: number; alpha: number } {
  const s = animationSec(layer, tMs)
  return {
    x: 0.5 + 0.22 * Math.sin(s * 0.5),
    y: 0.45 + 0.15 * Math.sin(s * 0.37),
    radius: 0.15 + (0.75 * layer.scale) / 100,
    alpha: (layer.opacity / 100) * energy,
  }
}

/** Altura (0–1) de cada barra do espectro, do grave ao agudo. */
export function spectrumBars(bins: Uint8Array, sampleRate: number, energy: number): number[] {
  const binHz = sampleRate / 2 / bins.length
  const [lowHz, highHz] = SPECTRUM_HZ
  const edge = (bar: number) => lowHz * (highHz / lowHz) ** (bar / SPECTRUM_BARS)
  return Array.from({ length: SPECTRUM_BARS }, (_, bar) => {
    const from = Math.floor(edge(bar) / binHz)
    const to = Math.max(from + 1, Math.floor(edge(bar + 1) / binHz))
    let sum = 0
    for (let i = from; i < to; i++) sum += bins[i] ?? 0
    return (sum / (to - from) / 255) * energy
  })
}
