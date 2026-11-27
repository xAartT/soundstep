import { describe, expect, it } from 'vitest'
import { addNote, clearWordTime, markWord, moveNote, moveWord, removeNote, setNoteLane } from './edit'
import { draft, line, noteSet, times } from './fixtures'

const DURATION = 4000

describe('remover', () => {
  it('apaga a nota selecionada', () => {
    expect(noteSet(removeNote(draft([], [[1, 100], [2, 200]]), 0))).toEqual(['2@200'])
  })

  it('palavra removida fica sem tempo e continua input', () => {
    const d = clearWordTime(draft([line(['a', 100])]), { line: 0, word: 0 })
    expect(d.lines[0]!.words[0]).toEqual({ text: 'a', input: true, timeMs: null })
  })
})

describe('mover palavra', () => {
  const d = draft([line(['a', 1000], ['b', 2000], ['c', 3000])])
  const b = { line: 0, word: 1 }

  it.each([
    [2500, 2500],
    [500, 1000],
    [3500, 3000],
  ])('para %i fica em %i (limitada às vizinhas)', (target, expected) => {
    expect(times(moveWord(d, b, target, DURATION))[0]![1]).toBe(expected)
  })

  it('ignora vizinhas sem tempo e sem input', () => {
    const d2 = draft([line(['a', 1000], ['b', null], ['x', 100, false], ['c', 2000])])
    expect(times(moveWord(d2, { line: 0, word: 3 }, 500, DURATION))[0]![3]).toBe(1000)
  })

  it('sem vizinhas fica entre 0 e a duração', () => {
    const d2 = draft([line(['a', 1000]), line(['x', 9000, false])])
    expect(times(moveWord(d2, { line: 0, word: 0 }, -50, DURATION))[0]![0]).toBe(0)
    expect(times(moveWord(d2, { line: 0, word: 0 }, 9999, DURATION))[0]![0]).toBe(DURATION)
  })

  it('não altera o rascunho original', () => {
    moveWord(d, b, 2500, DURATION)
    expect(times(d)).toEqual([[1000, 2000, 3000]])
  })
})

describe('mover e mudar coluna de nota', () => {
  const d = draft([], [
    [1, 1000],
    [1, 2000],
  ])

  it('move dentro de 0 e a duração', () => {
    expect(noteSet(moveNote(d, 1, 2500, DURATION))).toEqual(['1@1000', '1@2500'])
    expect(noteSet(moveNote(d, 1, 9000, DURATION))).toEqual(['1@1000', `1@${DURATION}`])
    expect(noteSet(moveNote(d, 0, -10, DURATION))).toEqual(['1@0', '1@2000'])
  })

  it('recusa mover para cima de outra nota da mesma coluna', () => {
    expect(moveNote(d, 1, 1000, DURATION)).toEqual(d)
  })

  it('muda a coluna e recusa duplicata', () => {
    expect(noteSet(setNoteLane(d, 1, 6))).toEqual(['1@1000', '6@2000'])
    const d2 = draft([], [
      [1, 1000],
      [2, 1000],
    ])
    expect(setNoteLane(d2, 1, 1)).toEqual(d2)
  })
})

describe('adicionar nota', () => {
  it('cria a nota arredondando o tempo', () => {
    const result = addNote(draft(), 3, 1234.4)
    expect(result.ok && noteSet(result.draft)).toEqual(['3@1234'])
  })

  it('recusa nota duplicada', () => {
    expect(addNote(draft([], [[3, 1234]]), 3, 1234).ok).toBe(false)
  })
})

describe('marcar no cursor', () => {
  const d = draft([line(['a', 1000], ['b', null], ['c', 3000])])

  it('dá o tempo do cursor à palavra quando respeita a ordem', () => {
    const result = markWord(d, { line: 0, word: 1 }, 2000.4, DURATION)
    expect(result.ok && times(result.draft)).toEqual([[1000, 2000, 3000]])
  })

  it('recusa fora de ordem informando o intervalo', () => {
    expect(markWord(d, { line: 0, word: 1 }, 3500, DURATION)).toEqual({
      ok: false,
      message: 'Fora de ordem: precisa ficar entre 1000 ms e 3000 ms',
    })
  })

  it('usa 0 e a duração quando não há vizinha', () => {
    const d2 = draft([line(['a', null])])
    expect(markWord(d2, { line: 0, word: 0 }, 5000, DURATION)).toEqual({
      ok: false,
      message: `Fora de ordem: precisa ficar entre 0 ms e ${DURATION} ms`,
    })
  })
})
