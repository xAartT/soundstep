import { describe, expect, it } from 'vitest'
import { FlashLimiter } from './flash'

const STEP = 10

describe('limite de flashes', () => {
  it('abre no máximo uma janela de subida rápida a cada 334 ms, somando todas as camadas', () => {
    const limiter = new FlashLimiter()
    const starts: number[] = []
    let previous = [0, 0]
    for (let t = 0; t <= 5000; t += STEP) {
      // Duas camadas piscando 10 vezes por segundo, alternadas.
      const wanted = t % 100 < 50 ? [1, 0] : [0, 1]
      const out = limiter.limit(wanted, t)
      out.forEach((v, i) => expect(v).toBeLessThanOrEqual(wanted[i]!))
      const fast = out.some((v, i) => v - previous[i]! > (0.3 * STEP) / 1000 + 1e-9)
      if (fast && (starts.length === 0 || t - starts.at(-1)! > 100)) starts.push(t)
      previous = out
    }
    const gaps = starts.slice(1).map((t, i) => t - starts[i]!)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(334)
    // E continua deixando os efeitos piscarem.
    expect(starts.length).toBeGreaterThan(5)
  })

  it('sobe na hora quando há janela, cai livremente e fora dela sobe no máximo 0,3 por segundo', () => {
    const limiter = new FlashLimiter()
    expect(limiter.limit([1], 0)).toEqual([1])
    expect(limiter.limit([0], 110)).toEqual([0])
    expect(limiter.limit([1], 210)[0]).toBeCloseTo(0.03)
    expect(limiter.limit([1], 340)).toEqual([1])
  })
})
