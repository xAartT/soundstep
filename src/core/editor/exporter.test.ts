import { describe, expect, it } from 'vitest'
import { parseChart } from '../chart'
import { exportDraft, playtestDraft, slugify } from './exporter'
import { draft, line } from './fixtures'

describe('slugify', () => {
  it.each([
    ['Minha Música!', 'minha-musica'],
    ['  --Olá   Mundo--  ', 'ola-mundo'],
    ['Track 2', 'track-2'],
    ['', 'chart'],
    ['!!!', 'chart'],
  ])('"%s" → %s', (title, expected) => {
    expect(slugify(title)).toBe(expected)
  })
})

describe('exportDraft', () => {
  const valid = {
    ...draft([line(['Walking', 2000], ['the', 2300, false], ['street', 2600])], [[5, 3000]]),
    meta: { title: 'Minha Música', artist: 'Eu', creator: 'Artur' },
  }

  it('gera o chart v1 com meta, startMs calculado e palavra sem input sem tempo', () => {
    const result = exportDraft(valid, 5000)
    if (!result.ok) throw new Error(result.errors.join('\n'))
    const expected = {
      formatVersion: 1,
      meta: { title: 'Minha Música', artist: 'Eu', creator: 'Artur' },
      lines: [
        {
          startMs: 500,
          words: [
            { text: 'Walking', input: true, timeMs: 2000 },
            { text: 'the', input: false },
            { text: 'street', input: true, timeMs: 2600 },
          ],
        },
      ],
      notes: [{ lane: 5, timeMs: 3000 }],
    }
    expect(JSON.parse(result.json)).toEqual(expected)
    expect(result.json).toBe(JSON.stringify(JSON.parse(result.json), null, 2))
    expect(result.fileName).toBe('minha-musica.json')
    expect(parseChart(result.json).ok).toBe(true)
  })

  it('bloqueia palavra de input sem tempo com uma mensagem única, sem erro por palavra', () => {
    const result = exportDraft(draft([line(['a', 1000], ['b', null])]), 5000)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toEqual(['Falta o tempo de 1 palavra: "b" (linha 1).'])
    expect(result.untimed).toEqual([{ line: 0, word: 1 }])
  })

  it('com várias palavras sem tempo cita o total e a primeira na ordem da letra', () => {
    const d = draft([line(['a', 1000], ['b', null]), line(['skip', null, false], ['love', null], ['you', 3000])])
    const result = exportDraft(d, 5000)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toEqual(['Faltam tempos em 2 palavras, a partir de "b" (linha 1).'])
    expect(result.untimed).toEqual([
      { line: 0, word: 1 },
      { line: 1, word: 1 },
    ])
  })

  it('mostra os outros erros depois da mensagem de palavras sem tempo', () => {
    const result = exportDraft(draft([line(['a', null])], [[1, 5000]]), 4000)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors[0]).toBe('Falta o tempo de 1 palavra: "a" (linha 1).')
    expect(result.errors.slice(1).some((e) => e.includes('notes[0].timeMs'))).toBe(true)
  })

  it('bloqueia input depois do fim do áudio', () => {
    const result = exportDraft(draft([], [[1, 5000]]), 4000)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.includes('notes[0].timeMs'))).toBe(true)
  })
})

describe('playtestDraft', () => {
  it('testa com as palavras sem tempo de fora, sem destaque, e conta quantas foram', () => {
    const d = draft([line(['a', 1000], ['b', null], ['c', null])], [[2, 1500]])
    const result = playtestDraft(d, 5000)
    if (!result.ok) throw new Error(result.errors.join('\n'))
    expect(result.skipped).toBe(2)
    expect(result.chart.lines[0]!.words).toEqual([
      { text: 'a', input: true, timeMs: 1000 },
      { text: 'b', input: false },
      { text: 'c', input: false },
    ])
  })

  it('sem palavras sem tempo não pula nada', () => {
    const result = playtestDraft(draft([line(['a', 1000])]), 5000)
    expect(result.ok && result.skipped).toBe(0)
  })

  it('continua bloqueando os outros erros', () => {
    const result = playtestDraft(draft([line(['a', null])], [[1, 5000]]), 4000)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.includes('notes[0].timeMs'))).toBe(true)
  })

  it('bloqueia quando, sem as palavras sem tempo, não sobra nenhum input', () => {
    expect(playtestDraft(draft([line(['a', null])]), 5000).ok).toBe(false)
  })

  it('roda só com as notas quando nenhuma palavra tem tempo', () => {
    const result = playtestDraft(draft([line(['a', null])], [[3, 1000]]), 5000)
    expect(result.ok && result.skipped).toBe(1)
  })
})
