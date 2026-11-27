import { describe, expect, it } from 'vitest'
import { GameClock } from './clock'

describe('GameClock com posição inicial', () => {
  it('começando em P, o tempo de jogo vai de P − 1500 até P durante a contagem', () => {
    let now = 10
    const clock = new GameClock(() => now)
    clock.start(5000)
    expect(clock.timeMs()).toBe(3500)
    now = 11.5
    expect(clock.timeMs()).toBe(5000)
  })
})
