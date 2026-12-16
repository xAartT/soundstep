import { beatMs } from '../tempo'
import type { Judgment, Tempo, VisualLayer } from '../types'

export type Band = 'bass' | 'mid' | 'treble'

const BAND_HZ: Record<Band, readonly [number, number]> = {
  bass: [20, 250],
  mid: [250, 4000],
  treble: [4000, 16000],
}
/** Duração da queda de um pulso (batida, acerto, erro). */
const PULSE_MS = 300
const OFF_BEAT_LEVEL = 0.7
const GOOD_LEVEL = 0.6
const FULL_COMBO = 50
/** Parte da energia que a camada mantém sem reação (a luz apaga). */
const REST_ENERGY = 0.3

/** Nível 0–1 de uma faixa do espectro (`bins` de 0 a 255, de 0 Hz à metade de `sampleRate`). */
export function bandLevel(bins: Uint8Array, sampleRate: number, band: Band): number {
  const [fromHz, toHz] = BAND_HZ[band]
  const binHz = sampleRate / 2 / bins.length
  let sum = 0
  let count = 0
  for (let i = Math.ceil(fromHz / binHz); i < bins.length && i * binHz < toHz; i++) {
    sum += bins[i]!
    count++
  }
  return count === 0 ? 0 : sum / count / 255
}

/** Nível 0–1 do volume, a partir das amostras (−1 a 1). */
export function volumeLevel(samples: Float32Array): number {
  let sum = 0
  for (const s of samples) sum += s * s
  return samples.length === 0 ? 0 : Math.min(1, 3 * Math.sqrt(sum / samples.length))
}

/** Pulso que nasce em `peak` e cai em linha reta até 0 em `decayMs`. */
const pulse = (peak: number, ageMs: number, decayMs = PULSE_MS) =>
  ageMs < 0 ? 0 : Math.max(0, peak * (1 - ageMs / decayMs))

/** Nível 0–1 da batida no instante `tMs`, com a grade estendida para antes do compasso 1. */
export function beatLevel(tempo: Tempo | undefined, tMs: number): number {
  if (!tempo) return 0
  const beat = beatMs(tempo)
  const index = Math.floor((tMs - tempo.firstBeatMs) / beat + 1e-9)
  const age = Math.max(0, tMs - tempo.firstBeatMs - index * beat)
  return pulse(index % tempo.beatsPerBar === 0 ? 1 : OFF_BEAT_LEVEL, age, Math.min(PULSE_MS, beat))
}

export function comboLevel(combo: number): number {
  return Math.min(1, combo / FULL_COMBO)
}

/** Nível de um Perfect feito há `ageMs`. */
export const perfectLevel = (ageMs: number): number => pulse(1, ageMs)

/** Níveis de acerto e erro a partir dos julgamentos da partida. */
export class JudgmentPulse {
  private events: { source: 'hit' | 'miss'; peak: number; tMs: number }[] = []

  record(judgment: Judgment, tMs: number): void {
    const source = judgment === 'perfect' || judgment === 'good' ? 'hit' : 'miss'
    this.events = this.events.filter((e) => tMs - e.tMs < PULSE_MS)
    this.events.push({ source, peak: judgment === 'good' ? GOOD_LEVEL : 1, tMs })
  }

  level(source: 'hit' | 'miss', tMs: number): number {
    return this.events.reduce((max, e) => (e.source === source ? Math.max(max, pulse(e.peak, tMs - e.tMs)) : max), 0)
  }
}

/** Presença 0–1 da camada no instante `tMs`, conforme os trechos dela. */
export function presenceAt(layer: VisualLayer, tMs: number): number {
  if (!layer.clips?.length) return 1
  const clip = layer.clips.find((c) => tMs >= c.startMs && tMs < c.endMs)
  if (!clip) return 0
  const entering = clip.fadeInMs > 0 ? (tMs - clip.startMs) / clip.fadeInMs : 1
  const leaving = clip.fadeOutMs > 0 ? (clip.endMs - tMs) / clip.fadeOutMs : 1
  return Math.min(1, entering, leaving)
}

/** Energia 0–1 da camada para o nível da fonte dela. */
export function layerEnergy(layer: VisualLayer, level: number): number {
  const intensity = layer.intensity / 100
  if (layer.reactTo === 'none') return intensity
  const reaction = Math.min(1, (level * layer.sensitivity) / 50)
  const base = layer.type === 'light' ? 0 : REST_ENERGY
  return intensity * (base + (1 - base) * reaction)
}
