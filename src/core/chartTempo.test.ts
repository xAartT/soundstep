import { describe, expect, it } from 'vitest'
import { parseChart } from './chart'

const base = {
  formatVersion: 1,
  meta: {},
  lines: [],
  notes: [{ lane: 1, timeMs: 1000 }],
}

describe('tempo no chart', () => {
  it('aceita e devolve um tempo válido', () => {
    const tempo = { bpm: 128.5, firstBeatMs: 350, beatsPerBar: 7, beatUnit: 8 }
    const result = parseChart(JSON.stringify({ ...base, tempo }))
    expect(result.ok && result.chart.tempo).toEqual(tempo)
  })

  it('chart sem tempo continua válido e sem tempo', () => {
    const result = parseChart(JSON.stringify(base))
    expect(result.ok).toBe(true)
    expect(result.ok && result.chart.tempo).toBeUndefined()
  })

  it.each<[string, unknown, string]>([
    ['tempo que não é objeto', 120, 'tempo'],
    ['bpm abaixo de 20', { bpm: 10, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 }, 'tempo.bpm'],
    ['bpm acima de 400', { bpm: 500, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 }, 'tempo.bpm'],
    ['firstBeatMs negativo', { bpm: 120, firstBeatMs: -1, beatsPerBar: 4, beatUnit: 4 }, 'tempo.firstBeatMs'],
    ['beatsPerBar 0', { bpm: 120, firstBeatMs: 0, beatsPerBar: 0, beatUnit: 4 }, 'tempo.beatsPerBar'],
    ['beatsPerBar 17', { bpm: 120, firstBeatMs: 0, beatsPerBar: 17, beatUnit: 4 }, 'tempo.beatsPerBar'],
    ['beatsPerBar fracionário', { bpm: 120, firstBeatMs: 0, beatsPerBar: 2.5, beatUnit: 4 }, 'tempo.beatsPerBar'],
    ['beatUnit 3', { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 3 }, 'tempo.beatUnit'],
  ])('rejeita %s apontando o caminho', (_name, tempo, path) => {
    const result = parseChart(JSON.stringify({ ...base, tempo }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.map((e) => e.path)).toContain(path)
  })
})
