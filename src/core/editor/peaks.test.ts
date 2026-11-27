import { describe, expect, it } from 'vitest'
import { computePeaks } from './peaks'

describe('computePeaks', () => {
  it.each<[number[], number, number[]]>([
    [[0, 0.5, -0.8, 0.2], 2, [0.5, 0.8]],
    [[0, 0.5, -0.8, 0.2], 4, [0, 0.5, 0.8, 0.2]],
    [[-0.3, 0.6], 4, [0, 0.3, 0, 0.6]],
    [[1.5, -2], 1, [1]],
  ])('picos de %j em %i intervalos → %j', (samples, buckets, expected) => {
    expect(computePeaks(samples, buckets)).toEqual(expected)
  })
})
