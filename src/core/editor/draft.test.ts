import { describe, expect, it } from 'vitest'
import { parseChart } from '../chart'
import { applyLyrics, canRecordVocal, draftFromChart, emptyDraft, hasVocalTimings, parseLyrics, toggleWordInput } from './draft'
import { draft, line } from './fixtures'

describe('rascunho inicial', () => {
  it('começa vazio sem chart carregado', () => {
    expect(emptyDraft()).toEqual({
      meta: { title: '', artist: '', creator: '' },
      tempo: null,
      grid: { division: '1/16', snapNotes: true, snapVocal: false },
      lines: [],
      notes: [],
    })
  })

  it('começa a partir do chart carregado, descartando os startMs', () => {
    const result = parseChart(
      JSON.stringify({
        formatVersion: 1,
        meta: { title: 'Song' },
        lines: [
          {
            startMs: 900,
            words: [
              { text: 'Oh', input: true, timeMs: 1000 },
              { text: 'the', input: false },
            ],
          },
        ],
        notes: [{ lane: 4, timeMs: 1500 }],
      }),
    )
    if (!result.ok) throw new Error('chart de teste inválido')
    expect(draftFromChart(result.chart)).toEqual({
      meta: { title: 'Song', artist: '', creator: '' },
      tempo: null,
      grid: { division: '1/16', snapNotes: true, snapVocal: false },
      lines: [
        {
          words: [
            { text: 'Oh', input: true, timeMs: 1000 },
            { text: 'the', input: false, timeMs: null },
          ],
        },
      ],
      notes: [{ lane: 4, timeMs: 1500 }],
    })
  })
})

describe('letra', () => {
  it('divide a letra colada em linhas não vazias e palavras, todas sem tempo', () => {
    expect(parseLyrics("  Oh, I'm blinded \n\n   by the  lights\n  \n2 (x2)")).toEqual([
      {
        words: [
          { text: 'Oh,', input: true, timeMs: null },
          { text: "I'm", input: true, timeMs: null },
          { text: 'blinded', input: true, timeMs: null },
        ],
      },
      {
        words: [
          { text: 'by', input: true, timeMs: null },
          { text: 'the', input: true, timeMs: null },
          { text: 'lights', input: true, timeMs: null },
        ],
      },
      {
        words: [
          { text: '2', input: false, timeMs: null },
          { text: '(x2)', input: true, timeMs: null },
        ],
      },
    ])
  })

  it('aplicar uma letra nova troca as linhas e mantém notas e meta', () => {
    const before = { ...draft([line(['old', 1000])], [[3, 2000]]), meta: { title: 'T', artist: 'A', creator: 'C' } }
    const after = applyLyrics(before, 'new words')
    expect(after.lines).toEqual([
      {
        words: [
          { text: 'new', input: true, timeMs: null },
          { text: 'words', input: true, timeMs: null },
        ],
      },
    ])
    expect(after.notes).toEqual(before.notes)
    expect(after.meta).toEqual(before.meta)
    expect(before.lines[0]!.words[0]!.text).toBe('old')
  })

  it.each([
    ['sem nenhum tempo vocal', draft([line(['a', null], ['b', null])]), false],
    ['com alguma palavra sincronizada', draft([line(['a', null], ['b', 1200])]), true],
  ])('detecta tempos vocais (confirmação ao reaplicar): %s', (_name, d, expected) => {
    expect(hasVocalTimings(d)).toBe(expected)
  })

  it('alterna input mantendo o tempo guardado', () => {
    const d = draft([line(['hey', 1000])])
    const off = toggleWordInput(d, 0, 0)
    expect(off.lines[0]!.words[0]).toEqual({ text: 'hey', input: false, timeMs: 1000 })
    expect(toggleWordInput(off, 0, 0).lines[0]!.words[0]).toEqual({ text: 'hey', input: true, timeMs: 1000 })
  })

  it('não deixa palavra sem letra virar input', () => {
    const d = draft([line(['2', null, false])])
    expect(toggleWordInput(d, 0, 0)).toEqual(d)
  })

  it.each([
    ['sem letra', draft(), false],
    ['só palavras sem input', draft([line(['la', null, false])]), false],
    ['com uma palavra de input', draft([line(['la', null, false], ['love', null])]), true],
  ])('só permite gravar o vocal com palavra de input: %s', (_name, d, expected) => {
    expect(canRecordVocal(d)).toBe(expected)
  })
})
