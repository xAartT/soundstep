import { describe, expect, it } from 'vitest'
import { draft, line } from './fixtures'
import { resumePoint, skippedNotice, untimedWords } from './untimed'

describe('palavras sem tempo', () => {
  it('lista as palavras de input sem tempo na ordem da letra, ignorando as sem input', () => {
    const d = draft([line(['a', 1000], ['b', null]), line(['x', null, false], ['c', null])])
    expect(untimedWords(d)).toEqual([
      { line: 0, word: 1 },
      { line: 1, word: 1 },
    ])
  })

  it.each([
    ['1 ms depois da palavra anterior com tempo', draft([line(['a', 1000], ['b', 2000], ['c', null])]), { line: 0, word: 2 }, 2001],
    ['pula vizinhas sem tempo até achar uma com tempo', draft([line(['a', 1000], ['b', null], ['c', null])]), { line: 0, word: 2 }, 1001],
    ['ignora palavras sem input', draft([line(['a', 1000], ['x', 9000, false], ['c', null])]), { line: 0, word: 2 }, 1001],
    ['0 quando não há palavra anterior com tempo', draft([line(['a', null], ['b', 2000])]), { line: 0, word: 0 }, 0],
  ])('cursor para continuar: %s', (_name, d, ref, expected) => {
    expect(resumePoint(d, ref)).toBe(expected)
  })

  it.each([
    [1, '1 palavra sem tempo ficou de fora do teste.'],
    [23, '23 palavras sem tempo ficaram de fora do teste.'],
  ])('aviso do teste com %i palavra(s)', (count, expected) => {
    expect(skippedNotice(count)).toBe(expected)
  })
})
