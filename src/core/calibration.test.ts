import { describe, expect, it } from 'vitest'
import { calibrationClicks, computeCalibration } from './calibration'

const clicks = Array.from({ length: 16 }, (_, i) => i * 500)
/** Toques nos cliques 4..15 (fora do aquecimento) com os desvios dados. */
function tapsWith(deviations: number[]): number[] {
  return deviations.map((d, i) => clicks[4 + i]! + d)
}

describe('calibração', () => {
  it('gera 16 cliques a cada 500 ms', () => {
    expect(calibrationClicks()).toEqual(clicks)
  })

  it('propõe a mediana dos desvios', () => {
    const result = computeCalibration(clicks, tapsWith([20, 25, 30, 10, 15, 20, 200, 20, 18, 22, 20, 21]))
    expect(result).toEqual({ ok: true, offsetMs: 20 })
  })

  it('com quantidade par usa a média dos dois centrais, arredondada', () => {
    const result = computeCalibration(clicks, tapsWith([10, 10, 10, 10, 15, 15, 15, 15]))
    expect(result).toEqual({ ok: true, offsetMs: 13 })
  })

  it('ignora toques pareados com os 4 cliques de aquecimento', () => {
    const warmup = [0 + 200, 500 + 200, 1000 + 200, 1500 + 200]
    const result = computeCalibration(clicks, [...warmup, ...tapsWith([-30, -30, -30, -30, -30, -30, -30, -30])])
    expect(result).toEqual({ ok: true, offsetMs: -30 })
  })

  it('descarta toques a mais de 250 ms de qualquer clique', () => {
    const far = [7500 + 260, 7500 + 400]
    const result = computeCalibration(clicks, [...tapsWith([5, 5, 5, 5, 5, 5, 5, 5]), ...far])
    expect(result).toEqual({ ok: true, offsetMs: 5 })
  })

  it('falha com menos de 8 toques válidos', () => {
    const result = computeCalibration(clicks, tapsWith([5, 5, 5, 5, 5, 5, 5]))
    expect(result).toEqual({ ok: false, message: 'Poucos toques válidos, tente de novo' })
  })
})
