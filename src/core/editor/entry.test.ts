import { describe, expect, it } from 'vitest'
import { parseChart } from '../chart'
import { canOpenEditor, playtestInputs } from './entry'

describe('abrir o editor', () => {
  it.each([
    ['ready', true],
    ['none', false],
    ['loading', false],
    ['error', false],
  ] as const)('com áudio %s → %s', (audio, expected) => {
    expect(canOpenEditor(audio)).toBe(expected)
  })
})

describe('testar do cursor', () => {
  it('descarta os inputs anteriores ao cursor', () => {
    const result = parseChart(
      JSON.stringify({
        formatVersion: 1,
        meta: {},
        lines: [{ startMs: 0, words: [{ text: 'a', input: true, timeMs: 500 }] }],
        notes: [
          { lane: 1, timeMs: 1000 },
          { lane: 2, timeMs: 1500 },
        ],
      }),
    )
    if (!result.ok) throw new Error('chart de teste inválido')
    expect(playtestInputs(result.chart, 1000).map((i) => i.timeMs)).toEqual([1000, 1500])
  })
})
