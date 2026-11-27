import { describe, expect, it } from 'vitest'
import type { Division } from './editor/types'
import {
  barMs,
  beatMs,
  gridLines,
  metronomeClicks,
  parseTempoForm,
  quarterMs,
  rollGridLines,
  snapTime,
  stepMs,
  tapTempo,
} from './tempo'
import type { Tempo } from './types'

const tempo = (bpm: number, beatsPerBar: number, beatUnit: Tempo['beatUnit'], firstBeatMs = 0): Tempo => ({
  bpm,
  firstBeatMs,
  beatsPerBar,
  beatUnit,
})

describe('durações', () => {
  it.each<[string, Tempo, number, number, number, number, number]>([
    ['120 BPM, 4/4', tempo(120, 4, 4), 500, 500, 2000, 125, 166.667],
    ['90 BPM, 3/4', tempo(90, 3, 4), 666.667, 666.667, 2000, 166.667, 222.222],
    ['120 BPM, 6/8', tempo(120, 6, 8), 500, 250, 1500, 125, 166.667],
  ])('%s', (_name, t, quarter, beat, bar, sixteenth, triplet) => {
    expect(quarterMs(t)).toBeCloseTo(quarter, 2)
    expect(beatMs(t)).toBeCloseTo(beat, 2)
    expect(barMs(t)).toBeCloseTo(bar, 2)
    expect(stepMs(t, '1/16')).toBeCloseTo(sixteenth, 2)
    expect(stepMs(t, '1/8T')).toBeCloseTo(triplet, 2)
  })

  it.each<[Division, number]>([
    ['1/4', 500],
    ['1/8', 250],
    ['1/16', 125],
  ])('passo de %s a 120 BPM é %i ms', (division, expected) => {
    expect(stepMs(tempo(120, 4, 4), division)).toBe(expected)
  })
})

describe('snapTime', () => {
  const t = tempo(120, 4, 4, 100)

  it.each([
    [160, 100],
    [170, 225],
    [162.5, 225],
    [30, 0],
    [100, 100],
    [-80, 0],
  ])('%s ms encaixa em %i ms (1/16, compasso 1 em 100 ms)', (input, expected) => {
    expect(snapTime(input, t, '1/16')).toBe(expected)
  })

  it('arredonda o ponto da grade para ms inteiro', () => {
    expect(snapTime(118, tempo(128, 4, 4), '1/16')).toBe(117)
  })
})

describe('gridLines', () => {
  it('marca compassos, tempos e subdivisões, numerando compassos a partir de firstBeatMs', () => {
    const lines = gridLines(tempo(120, 4, 4, 100), '1/8', 0, 2200)
    expect(lines.map((l) => [Math.round(l.timeMs), l.kind, l.bar])).toEqual([
      [100, 'bar', 1],
      [350, 'sub', null],
      [600, 'beat', null],
      [850, 'sub', null],
      [1100, 'beat', null],
      [1350, 'sub', null],
      [1600, 'beat', null],
      [1850, 'sub', null],
      [2100, 'bar', 2],
    ])
  })

  it('estende a grade antes do compasso 1, sem número de compasso', () => {
    const lines = gridLines(tempo(120, 4, 4, 600), '1/4', 0, 700)
    expect(lines.map((l) => [Math.round(l.timeMs), l.kind, l.bar])).toEqual([
      [100, 'beat', null],
      [600, 'bar', 1],
    ])
  })

  it('inclui todos os tempos mesmo quando a grade é mais larga que o tempo (6/8 com 1/4)', () => {
    const lines = gridLines(tempo(120, 6, 8), '1/4', 0, 1500)
    expect(lines.map((l) => [Math.round(l.timeMs), l.kind])).toEqual([
      [0, 'bar'],
      [250, 'beat'],
      [500, 'beat'],
      [750, 'beat'],
      [1000, 'beat'],
      [1250, 'beat'],
      [1500, 'bar'],
    ])
  })
})

describe('linhas do piano roll', () => {
  it('com tempo, caem nas batidas: fortes no compasso, fracas nos tempos', () => {
    expect(rollGridLines(tempo(120, 3, 4, 250), 0, 1800).map((l) => [Math.round(l.timeMs), l.strong])).toEqual([
      [250, true],
      [750, false],
      [1250, false],
      [1750, true],
    ])
  })

  it('sem tempo, continuam a cada 500 ms, fortes a cada 2000 ms', () => {
    expect(rollGridLines(null, 1000, 3000).map((l) => [l.timeMs, l.strong])).toEqual([
      [1000, false],
      [1500, false],
      [2000, true],
      [2500, false],
      [3000, false],
    ])
  })
})

describe('metrônomo', () => {
  it('clica em cada tempo, com acento no tempo 1 do compasso', () => {
    expect(metronomeClicks(tempo(120, 3, 4), 0, 2000).map((c) => [Math.round(c.timeMs), c.accent])).toEqual([
      [0, true],
      [500, false],
      [1000, false],
      [1500, true],
    ])
  })
})

describe('tap tempo', () => {
  it.each<[string, number[], number | null]>([
    ['4 toques regulares', [0, 500, 1000, 1500], 120],
    ['usa a mediana dos intervalos', [0, 490, 1010, 1500, 2000], 121.2],
    ['menos de 4 toques', [0, 500, 1000], null],
    ['recomeça depois de 2 s parado', [0, 3000, 3500, 4000, 4500], 120],
    ['recomeço com poucos toques', [0, 500, 1000, 3500, 4000], null],
  ])('%s', (_name, taps, expected) => {
    expect(tapTempo(taps)).toBe(expected)
  })
})

describe('painel de tempo', () => {
  const fields = { bpm: '128', firstBeatMs: '350', beatsPerBar: '4', beatUnit: '4' }

  it('lê um tempo válido', () => {
    expect(parseTempoForm(fields)).toEqual({ ok: true, tempo: { bpm: 128, firstBeatMs: 350, beatsPerBar: 4, beatUnit: 4 } })
  })

  it('BPM vazio quer dizer sem tempo', () => {
    expect(parseTempoForm({ ...fields, bpm: '  ', beatsPerBar: 'x' })).toEqual({ ok: true, tempo: null })
  })

  it('aceita vírgula decimal', () => {
    const result = parseTempoForm({ ...fields, bpm: '128,5' })
    expect(result.ok && result.tempo?.bpm).toBe(128.5)
  })

  it.each<[string, Partial<typeof fields>, string]>([
    ['BPM abaixo de 20', { bpm: '19' }, 'bpm'],
    ['BPM acima de 400', { bpm: '401' }, 'bpm'],
    ['BPM não numérico', { bpm: 'rápido' }, 'bpm'],
    ['início negativo', { firstBeatMs: '-1' }, 'firstBeatMs'],
    ['numerador 0', { beatsPerBar: '0' }, 'beatsPerBar'],
    ['numerador 17', { beatsPerBar: '17' }, 'beatsPerBar'],
    ['numerador fracionário', { beatsPerBar: '3.5' }, 'beatsPerBar'],
    ['denominador 3', { beatUnit: '3' }, 'beatUnit'],
  ])('recusa %s apontando o campo', (_name, change, field) => {
    const result = parseTempoForm({ ...fields, ...change })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(Object.keys(result.errors)).toContain(field)
  })
})
