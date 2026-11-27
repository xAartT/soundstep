import { describe, expect, it } from 'vitest'
import { Judge } from './judge'
import type { GameInput } from './types'

function input(id: number, key: string, timeMs: number): GameInput {
  return { id, kind: /[a-z]/.test(key) ? 'vocal' : 'note', key, timeMs }
}

describe('Judge — janelas de julgamento', () => {
  it.each([
    [0, 'perfect'],
    [50, 'perfect'],
    [-50, 'perfect'],
    [51, 'good'],
    [-51, 'good'],
    [100, 'good'],
    [-100, 'good'],
  ])('toque com Δ=%i ms é %s', (delta, expected) => {
    const judge = new Judge([input(1, 'a', 1000)])
    const event = judge.press('a', 1000 + delta)
    expect(event.judgment).toBe(expected)
    expect(event.inputId).toBe(1)
    expect(event.deltaMs).toBe(delta)
  })

  it.each([101, -101])('toque com Δ=%i ms é toque perdido e o input continua pendente', (delta) => {
    const judge = new Judge([input(1, 'a', 1000)])
    expect(judge.press('a', 1000 + delta).judgment).toBe('stray')
    expect(judge.judgmentOf(1)).toBeNull()
  })

  it('julga o input não julgado de menor tempo quando dois da mesma tecla estão na janela', () => {
    const judge = new Judge([input(1, 'b', 1000), input(2, 'b', 1150)])
    const first = judge.press('b', 1100)
    expect(first.inputId).toBe(1)
    expect(first.judgment).toBe('good')
    const second = judge.press('b', 1150)
    expect(second.inputId).toBe(2)
    expect(second.judgment).toBe('perfect')
  })

  it('julga letra e número no mesmo instante de forma independente', () => {
    const judge = new Judge([input(1, 'a', 1000), input(2, '3', 1000)])
    expect(judge.press('3', 1000).inputId).toBe(2)
    expect(judge.judgmentOf(1)).toBeNull()
    expect(judge.press('a', 1010).inputId).toBe(1)
  })

  it('tecla sem nenhum input correspondente é toque perdido', () => {
    const judge = new Judge([input(1, 'a', 1000)])
    const event = judge.press('z', 1000)
    expect(event).toEqual({ judgment: 'stray', inputId: null, key: 'z', deltaMs: null })
  })
})

describe('Judge — miss automático', () => {
  it('não marca Miss enquanto o tempo não passa de timeMs + 100', () => {
    const judge = new Judge([input(1, 'a', 1000)])
    expect(judge.advance(1100)).toEqual([])
    expect(judge.judgmentOf(1)).toBeNull()
  })

  it('marca Miss quando o tempo passa de timeMs + 100', () => {
    const judge = new Judge([input(1, 'a', 1000)])
    const events = judge.advance(1101)
    expect(events).toEqual([{ judgment: 'miss', inputId: 1, key: 'a', deltaMs: null }])
    expect(judge.judgmentOf(1)).toBe('miss')
  })

  it('não marca Miss em input já julgado nem marca o mesmo Miss duas vezes', () => {
    const judge = new Judge([input(1, 'a', 1000), input(2, 'b', 1000)])
    judge.press('a', 1000)
    expect(judge.advance(2000).map((e) => e.inputId)).toEqual([2])
    expect(judge.advance(3000)).toEqual([])
  })

  it('no fim do áudio os inputs restantes viram Miss', () => {
    const judge = new Judge([input(1, 'a', 1000), input(2, '4', 9000)])
    judge.press('a', 1000)
    expect(judge.finish().map((e) => e.inputId)).toEqual([2])
    expect(judge.stats().miss).toBe(1)
  })
})

describe('Judge — combo e acurácia', () => {
  it('começa com tudo zerado e acurácia 0', () => {
    expect(new Judge([input(1, 'a', 1000)]).stats()).toEqual({
      perfect: 0,
      good: 0,
      miss: 0,
      stray: 0,
      combo: 0,
      maxCombo: 0,
      accuracy: 0,
    })
  })

  it('soma combo em Perfect e Good, zera em Miss e guarda o combo máximo', () => {
    const judge = new Judge([input(1, 'a', 1000), input(2, 'b', 2000), input(3, 'c', 3000), input(4, 'd', 4000)])
    judge.press('a', 1000) // perfect
    judge.press('b', 2080) // good
    judge.advance(3200) // miss em c
    judge.press('d', 4000) // perfect
    expect(judge.stats()).toEqual({
      perfect: 2,
      good: 1,
      miss: 1,
      stray: 0,
      combo: 1,
      maxCombo: 2,
      accuracy: 62.5,
    })
  })

  it('toque perdido zera o combo e não altera a acurácia', () => {
    const judge = new Judge([input(1, 'a', 1000), input(2, 'b', 2000)])
    judge.press('a', 1000)
    judge.press('b', 2000)
    judge.press('q', 2500)
    const stats = judge.stats()
    expect(stats.stray).toBe(1)
    expect(stats.combo).toBe(0)
    expect(stats.maxCombo).toBe(2)
    expect(stats.accuracy).toBe(100)
  })

  it('arredonda a acurácia para uma casa decimal', () => {
    const judge = new Judge([input(1, 'a', 1000), input(2, 'b', 2000), input(3, 'c', 3000)])
    judge.press('a', 1000) // perfect
    judge.press('b', 2070) // good
    judge.press('c', 3070) // good
    expect(judge.stats().accuracy).toBe(66.7)
  })
})
