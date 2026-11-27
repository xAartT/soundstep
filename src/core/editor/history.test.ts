import { describe, expect, it } from 'vitest'
import { History } from './history'

describe('desfazer e refazer', () => {
  it('desfaz e refaz passos', () => {
    const h = new History('a')
    h.push('b')
    h.push('c')
    expect(h.undo()).toBe('b')
    expect(h.undo()).toBe('a')
    expect(h.canUndo).toBe(false)
    expect(h.undo()).toBe('a')
    expect(h.redo()).toBe('b')
    expect(h.current).toBe('b')
  })

  it('alteração nova depois de desfazer descarta o refazer', () => {
    const h = new History('a')
    h.push('b')
    h.undo()
    h.push('x')
    expect(h.canRedo).toBe(false)
    expect(h.redo()).toBe('x')
    expect(h.undo()).toBe('a')
  })

  it('guarda até 100 passos', () => {
    const h = new History(0)
    for (let i = 1; i <= 105; i++) h.push(i)
    let undos = 0
    while (h.canUndo) {
      h.undo()
      undos++
    }
    expect(undos).toBe(100)
    expect(h.current).toBe(5)
  })
})
