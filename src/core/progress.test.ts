import { describe, expect, it } from 'vitest'
import { progressPercent } from './progress'

describe('progressPercent', () => {
  it.each([
    [0, 1000, 0],
    [500, 1000, 50],
    [1000, 1000, 100],
    [-1500, 1000, 0],
    [2000, 1000, 100],
  ])('t=%i de %i ms → %i%%', (t, duration, expected) => {
    expect(progressPercent(t, duration)).toBe(expected)
  })
})
