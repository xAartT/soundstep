import { describe, expect, it } from 'vitest'
import { GameClock } from './clock'

function fakeSource(start: number) {
  let now = start
  return { now: () => now, set: (s: number) => (now = s) }
}

describe('GameClock', () => {
  it('começa em −1500 ms (contagem) e chega a 0 ms depois de 1,5 s', () => {
    const src = fakeSource(10)
    const clock = new GameClock(src.now)
    clock.start()
    expect(clock.timeMs()).toBe(-1500)
    src.set(11.5)
    expect(clock.timeMs()).toBe(0)
    src.set(12)
    expect(clock.timeMs()).toBe(500)
  })

  it('congela o tempo na pausa e retoma do mesmo ponto', () => {
    const src = fakeSource(10)
    const clock = new GameClock(src.now)
    clock.start()
    src.set(12)
    clock.pause()
    expect(clock.paused).toBe(true)
    src.set(20)
    expect(clock.timeMs()).toBe(500)
    clock.resume()
    expect(clock.paused).toBe(false)
    src.set(21)
    expect(clock.timeMs()).toBe(1500)
  })
})
