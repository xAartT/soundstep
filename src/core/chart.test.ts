import { describe, expect, it } from 'vitest'
import { buildInputs, checkDuration, parseChart } from './chart'
import type { Chart } from './types'

function validChart(): any {
  return {
    formatVersion: 1,
    meta: { title: 'T', artist: 'A', creator: 'C' },
    lines: [
      {
        startMs: 0,
        words: [
          { text: 'Oh,', input: true, timeMs: 1200 },
          { text: "I'm", input: true, timeMs: 1480 },
          { text: 'blinded', input: false },
        ],
      },
    ],
    notes: [
      { lane: 1, timeMs: 2000 },
      { lane: 5, timeMs: 2000 },
    ],
  }
}

function paths(json: string): string[] {
  const result = parseChart(json)
  if (result.ok) return []
  return result.errors.map((e) => e.path)
}

describe('parseChart', () => {
  it('aceita um chart válido', () => {
    const result = parseChart(JSON.stringify(validChart()))
    expect(result.ok).toBe(true)
  })

  it('aceita acorde, letra e número no mesmo instante, e palavra sem input sem tempo nem letra', () => {
    const c = validChart()
    c.lines[0].words.push({ text: '2', input: false })
    c.lines[0].words.push({ text: 'a', input: true, timeMs: 2000 })
    expect(parseChart(JSON.stringify(c)).ok).toBe(true)
  })

  it('aceita chart só instrumental e chart só vocal', () => {
    const onlyNotes = validChart()
    onlyNotes.lines = []
    const onlyVocal = validChart()
    onlyVocal.notes = []
    expect(parseChart(JSON.stringify(onlyNotes)).ok).toBe(true)
    expect(parseChart(JSON.stringify(onlyVocal)).ok).toBe(true)
  })

  it('rejeita texto que não é JSON com a mensagem "JSON inválido"', () => {
    const result = parseChart('{ não é json')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]!.message).toContain('JSON inválido')
    }
  })

  it.each<[string, (c: any) => void, string]>([
    ['formatVersion diferente de 1', (c) => (c.formatVersion = 2), 'formatVersion'],
    ['lines ausente', (c) => delete c.lines, 'lines'],
    ['notes que não é array', (c) => (c.notes = {}), 'notes'],
    ['startMs negativo', (c) => (c.lines[0].startMs = -1), 'lines[0].startMs'],
    ['timeMs ausente em palavra de input', (c) => delete c.lines[0].words[0].timeMs, 'lines[0].words[0].timeMs'],
    ['timeMs não numérico', (c) => (c.lines[0].words[1].timeMs = '1480'), 'lines[0].words[1].timeMs'],
    ['timeMs negativo em nota', (c) => (c.notes[0].timeMs = -5), 'notes[0].timeMs'],
    ['lane 0', (c) => (c.notes[0].lane = 0), 'notes[0].lane'],
    ['lane 8', (c) => (c.notes[0].lane = 8), 'notes[0].lane'],
    ['lane não inteira', (c) => (c.notes[0].lane = 2.5), 'notes[0].lane'],
    ['texto vazio em palavra de input', (c) => (c.lines[0].words[0].text = ''), 'lines[0].words[0].text'],
    ['palavra de input sem letra', (c) => (c.lines[0].words[0].text = '2'), 'lines[0].words[0].text'],
    [
      'duas notas na mesma coluna no mesmo instante',
      (c) => c.notes.push({ lane: 1, timeMs: 2000 }),
      'notes[2]',
    ],
    [
      'duas palavras de mesma tecla no mesmo instante',
      (c) => c.lines[0].words.push({ text: 'oh', input: true, timeMs: 1200 }),
      'lines[0].words[3]',
    ],
  ])('rejeita %s indicando o caminho do campo', (_name, mutate, path) => {
    const c = validChart()
    mutate(c)
    expect(paths(JSON.stringify(c))).toContain(path)
  })

  it('rejeita chart sem nenhum input', () => {
    const c = validChart()
    c.notes = []
    c.lines[0].words = [{ text: 'blinded', input: false }]
    expect(parseChart(JSON.stringify(c)).ok).toBe(false)
  })

  it('lista todos os erros de uma vez, não só o primeiro', () => {
    const c = validChart()
    c.lines[0].startMs = -1
    c.notes[1].lane = 9
    const found = paths(JSON.stringify(c))
    expect(found).toContain('lines[0].startMs')
    expect(found).toContain('notes[1].lane')
  })
})

describe('buildInputs', () => {
  it('gera um input por palavra de input, com tecla derivada, e um por nota, com a tecla da coluna', () => {
    const result = parseChart(JSON.stringify(validChart()))
    if (!result.ok) throw new Error('chart de teste deveria ser válido')
    const inputs = buildInputs(result.chart)
    const summary = inputs.map((i) => [i.kind, i.key, i.timeMs]).sort()
    expect(summary).toEqual(
      [
        ['vocal', 'o', 1200],
        ['vocal', 'i', 1480],
        ['note', '1', 2000],
        ['note', '5', 2000],
      ].sort(),
    )
    expect(new Set(inputs.map((i) => i.id)).size).toBe(inputs.length)
  })
})

describe('checkDuration', () => {
  const chart = validChart() as Chart

  it('aponta input posterior ao fim do áudio', () => {
    const errors = checkDuration(chart, 1999)
    expect(errors.map((e) => e.path)).toEqual(expect.arrayContaining(['notes[0].timeMs', 'notes[1].timeMs']))
  })

  it('aceita input exatamente no fim do áudio', () => {
    expect(checkDuration(chart, 2000)).toEqual([])
  })
})
