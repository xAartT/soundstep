import { describe, expect, it } from 'vitest'
import { draft, line, noteSet, times } from './fixtures'
import { NotesPass, recordedTime, VocalPass } from './recording'

describe('recordedTime', () => {
  it.each([
    [1234.6, 30, 1205],
    [1000, -20, 1020],
    [999.4, 0, 999],
  ])('bruto %s com offset %s → %s ms', (raw, offset, expected) => {
    expect(recordedTime(raw, offset)).toBe(expected)
  })
})

describe('passada vocal', () => {
  it('cada letra dá o tempo à próxima palavra de input, pulando as sem input', () => {
    const d = draft([line(['Walking', null], ['the', null, false], ['street', null]), line(['Lights', null])])
    const pass = new VocalPass(d, 0)
    expect(pass.pointer()).toEqual({ line: 0, word: 0 })
    expect(pass.tap(100)).toBe('assigned')
    expect(pass.tap(200)).toBe('assigned')
    expect(pass.pointer()).toEqual({ line: 1, word: 0 })
    expect(times(pass.preview())).toEqual([[100, null, 200], [null]])
  })

  it('ignora toques antes do início da gravação', () => {
    const pass = new VocalPass(draft([line(['a', null])]), 1000)
    expect(pass.tap(999)).toBe('ignored')
    expect(pass.pointer()).toEqual({ line: 0, word: 0 })
  })

  it('avisa quando todas as palavras já têm tempo e ignora os toques', () => {
    const pass = new VocalPass(draft([line(['a', null])]), 0)
    expect(pass.tap(100)).toBe('assigned')
    expect(pass.pointer()).toBeNull()
    expect(pass.tap(200)).toBe('exhausted')
    expect(times(pass.preview())).toEqual([[100]])
  })

  it('começa na primeira palavra sem tempo ou com tempo a partir do cursor', () => {
    const d = draft([line(['a', 1000], ['b', 2000], ['c', 3000], ['d', 4000])])
    const pass = new VocalPass(d, 1500)
    expect(pass.pointer()).toEqual({ line: 0, word: 1 })
  })

  it('ao parar, palavras do trecho não alcançadas ficam sem tempo e o resto não muda', () => {
    const d = draft([line(['a', 1000], ['b', 2000], ['c', 3000], ['d', 4000])])
    const pass = new VocalPass(d, 1500)
    pass.tap(1600)
    expect(times(pass.finish(3500))).toEqual([[1000, 1600, null, 4000]])
    expect(times(d)).toEqual([[1000, 2000, 3000, 4000]])
  })

  it('palavra com tempo exatamente no instante de parada conta como dentro do trecho', () => {
    const d = draft([line(['a', null], ['b', 3500])])
    const pass = new VocalPass(d, 0)
    pass.tap(1000)
    expect(times(pass.finish(3500))).toEqual([[1000, null]])
  })
})

describe('passada de notas', () => {
  it('cria notas e, ao parar, substitui as notas antigas do trecho', () => {
    const d = draft([], [
      [1, 500],
      [2, 1000],
      [3, 2000],
      [4, 5000],
    ])
    const pass = new NotesPass(d, 800)
    expect(pass.press(5, 900)).toBe(true)
    expect(pass.press(6, 700)).toBe(false)
    expect(noteSet(pass.preview())).toContain('5@900')
    expect(noteSet(pass.finish(3000))).toEqual(['1@500', '4@5000', '5@900'])
    expect(noteSet(d)).toEqual(['1@500', '2@1000', '3@2000', '4@5000'])
  })

  it('ignora toque que repetiria uma nota da própria passada', () => {
    const pass = new NotesPass(draft(), 0)
    expect(pass.press(3, 1000)).toBe(true)
    expect(pass.press(3, 1000)).toBe(false)
    expect(noteSet(pass.finish(2000))).toEqual(['3@1000'])
  })

  it('nota regravada no mesmo lugar de uma antiga do trecho não duplica', () => {
    const pass = new NotesPass(draft([], [[2, 1000]]), 0)
    expect(pass.press(2, 1000)).toBe(true)
    expect(noteSet(pass.finish(2000))).toEqual(['2@1000'])
  })
})
