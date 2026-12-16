import { describe, expect, it } from 'vitest'
import { lapChart } from '../training'
import type { Chart, Judgment, Tempo, VisualLayer } from '../types'
import { layer } from './fixtures'
import { bandLevel, beatLevel, comboLevel, JudgmentPulse, layerEnergy, volumeLevel } from './reaction'

const T120: Tempo = { bpm: 120, firstBeatMs: 1000, beatsPerBar: 4, beatUnit: 4 }

describe('níveis das fontes', () => {
  it.each([
    ['bass', 20, 250],
    ['mid', 250, 4000],
    ['treble', 4000, 16000],
  ] as const)('%s é a média do espectro entre %i e %i Hz', (band, from, to) => {
    const rate = 48000
    const inside = (i: number) => (i * rate) / 2 / 1024 >= from && (i * rate) / 2 / 1024 < to
    const only = Uint8Array.from({ length: 1024 }, (_, i) => (inside(i) ? 51 : 0))
    const others = Uint8Array.from({ length: 1024 }, (_, i) => (inside(i) ? 0 : 255))
    expect(bandLevel(only, rate, band)).toBeCloseTo(0.2)
    expect(bandLevel(others, rate, band)).toBe(0)
  })

  it.each([
    [0, 0],
    [0.1, 0.3],
    [0.5, 1],
  ])('volume com RMS %f vale %f', (amplitude, expected) => {
    const samples = Float32Array.from({ length: 256 }, (_, i) => (i % 2 ? amplitude : -amplitude))
    expect(volumeLevel(samples)).toBeCloseTo(expected)
  })

  it.each<[string, Tempo | undefined, number, number]>([
    ['tempo 1', T120, 1000, 1],
    ['metade da queda', T120, 1150, 0.5],
    ['fim da queda', T120, 1300, 0],
    ['outro tempo', T120, 1500, 0.7],
    ['queda de outro tempo', T120, 1650, 0.35],
    ['tempo 1 antes do compasso 1', T120, -1000, 1],
    ['outro tempo antes do compasso 1', T120, 500, 0.7],
    ['tempo mais curto que 300 ms', { ...T120, bpm: 400, firstBeatMs: 0 }, 75, 0.5],
    ['sem BPM', undefined, 1000, 0],
  ])('batida: %s', (_name, tempo, t, expected) => {
    expect(beatLevel(tempo, t)).toBeCloseTo(expected)
  })

  it.each<[Judgment, number, number]>([
    ['perfect', 1, 0],
    ['good', 0.6, 0],
    ['miss', 0, 1],
    ['stray', 0, 1],
  ])('%s acende acerto em %f e erro em %f, e apaga em 300 ms', (judgment, hit, miss) => {
    const pulse = new JudgmentPulse()
    pulse.record(judgment, 1000)
    const at = (t: number) => [pulse.level('hit', t), pulse.level('miss', t)]
    expect(at(1000)).toEqual([expect.closeTo(hit), expect.closeTo(miss)])
    expect(at(1150)).toEqual([expect.closeTo(hit / 2), expect.closeTo(miss / 2)])
    expect(at(1300)).toEqual([expect.closeTo(0), expect.closeTo(0)])
  })

  it('com dois acertos próximos vale o maior, sem somar', () => {
    const pulse = new JudgmentPulse()
    pulse.record('perfect', 1000)
    pulse.record('good', 1030)
    expect(pulse.level('hit', 1030)).toBeCloseTo(0.9)
    expect(pulse.level('hit', 1300)).toBeCloseTo(0.06)
  })

  it.each([
    [0, 0],
    [25, 0.5],
    [50, 1],
    [80, 1],
  ])('combo de %i vale %f', (combo, expected) => {
    expect(comboLevel(combo)).toBeCloseTo(expected)
  })
})

describe('energia da camada', () => {
  it.each<[string, Partial<VisualLayer>, number, number]>([
    ['sensibilidade 50 não altera o nível', {}, 0.5, 0.39],
    ['mantém a base em silêncio', {}, 0, 0.18],
    ['sensibilidade 100 dobra o nível', { sensitivity: 100 }, 0.25, 0.39],
    ['reação limitada a 1', { sensitivity: 100 }, 0.9, 0.6],
    ['sensibilidade 0 anula a reação', { sensitivity: 0 }, 1, 0.18],
    ['luz apaga sem reação', { type: 'light' }, 0, 0],
    ['luz segue o nível', { type: 'light' }, 0.5, 0.3],
    ['sem fonte fica na intensidade', { reactTo: 'none' }, 0, 0.6],
    ['luz sem fonte fica na intensidade', { type: 'light', reactTo: 'none' }, 0, 0.6],
  ])('%s', (_name, change, level, expected) => {
    expect(layerEnergy(layer(change), level)).toBeCloseTo(expected)
  })
})

describe('efeitos no Modo Treino', () => {
  it('mantém as camadas do mapa e segue a batida da música desacelerada', () => {
    const chart: Chart = {
      formatVersion: 1,
      meta: {},
      tempo: T120,
      visual: { layers: [layer()] },
      lines: [{ startMs: 1000, words: [] }],
      notes: [],
    }
    const lap = lapChart(chart, { from: 0, to: 0 }, { fromMs: 1000, toMs: 5000 }, 0.5)
    expect(lap.visual).toEqual(chart.visual)
    expect([0, 500, 1000].map((t) => beatLevel(lap.tempo, t))).toEqual([1, 0, 0.7].map((n) => expect.closeTo(n)))
  })
})
