import { describe, expect, it } from 'vitest'
import { formatPosition, Transport } from './transport'

function fakeSource(start: number) {
  let now = start
  return { now: () => now, set: (s: number) => (now = s) }
}

describe('Transport', () => {
  it('começa parado em 0, avança tocando e congela na pausa', () => {
    const src = fakeSource(1)
    const tr = new Transport(src.now, 10000)
    expect(tr.positionMs()).toBe(0)
    expect(tr.playing).toBe(false)
    tr.play()
    src.set(2.5)
    expect(tr.positionMs()).toBe(1500)
    tr.pause()
    src.set(9)
    expect(tr.positionMs()).toBe(1500)
    expect(tr.playing).toBe(false)
  })

  it('buscar durante a reprodução continua tocando da nova posição', () => {
    const src = fakeSource(0)
    const tr = new Transport(src.now, 10000)
    tr.play()
    src.set(1)
    tr.seek(5000)
    src.set(1.5)
    expect(tr.positionMs()).toBe(5500)
    expect(tr.playing).toBe(true)
  })

  it('mantém o cursor entre 0 e a duração', () => {
    const src = fakeSource(0)
    const tr = new Transport(src.now, 10000)
    tr.seek(-5)
    expect(tr.positionMs()).toBe(0)
    tr.seek(20000)
    expect(tr.positionMs()).toBe(10000)
    tr.seek(9000)
    tr.play()
    src.set(5)
    expect(tr.positionMs()).toBe(10000)
  })
})

describe('formatPosition', () => {
  it.each([
    [0, '0:00.000'],
    [5, '0:00.005'],
    [61234, '1:01.234'],
    [600000, '10:00.000'],
  ])('%i ms → %s', (ms, expected) => {
    expect(formatPosition(ms)).toBe(expected)
  })
})
