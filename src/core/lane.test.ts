import { describe, expect, it } from 'vitest'
import { buildInputs, parseChart } from './chart'
import { assignRows, groupWords, laneX } from './lane'

describe('posição na pista', () => {
  it.each([
    ['no tempo do input, na linha de acerto', 5000, 100],
    ['1500 ms antes, na borda direita', 3500, 1100],
    ['750 ms antes, no meio', 4250, 600],
    ['depois do tempo, à esquerda da linha', 5750, -400],
  ])('%s', (_name, t, expected) => {
    expect(laneX(t, 5000, 100, 1100)).toBe(expected)
  })
})

describe('grupos de palavras', () => {
  function chart(lines: { text: string; timeMs?: number }[][]) {
    const result = parseChart(
      JSON.stringify({
        formatVersion: 1,
        meta: {},
        lines: lines.map((words, i) => ({
          startMs: i * 1000,
          words: words.map((w) => (w.timeMs === undefined ? { text: w.text, input: false } : { text: w.text, input: true, timeMs: w.timeMs })),
        })),
        notes: [{ lane: 1, timeMs: 9000 }],
      }),
    )
    if (!result.ok) throw new Error(JSON.stringify(result.errors))
    return result.chart
  }

  it('junta as palavras sem input à palavra de input anterior, inclusive de outra linha', () => {
    const c = chart([
      [{ text: '(intro)' }, { text: 'Walking', timeMs: 1000 }, { text: 'down', timeMs: 1300 }, { text: 'the' }, { text: "'street", timeMs: 1800 }],
      [{ text: 'oh' }, { text: 'Lights', timeMs: 2500 }],
    ])
    const groups = groupWords(c, buildInputs(c))
    expect(groups.map((g) => [g.timeMs, g.words.map((w) => [w.text, w.isInput, w.keyIndex])])).toEqual([
      [1000, [['(intro)', false, -1], ['Walking', true, 0]]],
      [1300, [['down', true, 0], ['the', false, -1]]],
      [1800, [["'street", true, 1], ['oh', false, -1]]],
      [2500, [['Lights', true, 0]]],
    ])
  })

  it('ancora cada grupo no input vocal correspondente', () => {
    const c = chart([[{ text: 'a', timeMs: 100 }, { text: 'b', timeMs: 200 }]])
    const inputs = buildInputs(c)
    const groups = groupWords(c, inputs)
    expect(groups.map((g) => inputs.find((i) => i.id === g.inputId)?.timeMs)).toEqual([100, 200])
  })

  it('sem palavra de input, não há grupos', () => {
    const c = chart([[{ text: 'la' }, { text: 'la' }]])
    expect(groupWords(c, buildInputs(c))).toEqual([])
  })
})

describe('zigue-zague', () => {
  it.each<[string, { left: number; right: number }[], number[]]>([
    ['separadas ficam todas em cima', [{ left: 0, right: 100 }, { left: 112, right: 200 }, { left: 250, right: 300 }], [0, 0, 0]],
    [
      'desce quando encostaria e volta quando cabe',
      [{ left: 0, right: 100 }, { left: 105, right: 200 }, { left: 150, right: 260 }, { left: 300, right: 400 }],
      [0, 1, 0, 0],
    ],
    [
      'sem espaço em nenhuma, vai para a que termina antes',
      [{ left: 0, right: 100 }, { left: 50, right: 150 }, { left: 60, right: 170 }],
      [0, 1, 0],
    ],
  ])('%s', (_name, spans, expected) => {
    expect(assignRows(spans)).toEqual(expected)
  })
})
