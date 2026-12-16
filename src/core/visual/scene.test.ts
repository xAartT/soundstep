import { describe, expect, it } from 'vitest'
import { getTheme, layerColor } from '../theme'
import type { LayerColor } from '../types'
import { EFFECTS_BEHIND_LANE } from './backdrop'
import { layer } from './fixtures'
import { gradientAt, lightAt, particlesAt, spectrumBars } from './scene'

describe.each([
  ['gradiente', gradientAt],
  ['partículas', particlesAt],
  ['luz', lightAt],
])('animação: %s', (_name, at) => {
  it('repete o mesmo quadro no mesmo instante e muda com o tempo', () => {
    expect(at(layer(), 0.5, 1234)).toEqual(at(layer(), 0.5, 1234))
    expect(at(layer(), 0.5, 1234)).not.toEqual(at(layer(), 0.5, 2000))
  })

  it('anda no dobro da velocidade em 100 e para em 0', () => {
    expect(at(layer({ speed: 100 }), 0.5, 700)).toEqual(at(layer({ speed: 50 }), 0.5, 1400))
    expect(at(layer({ speed: 0 }), 0.5, 700)).toEqual(at(layer({ speed: 0 }), 0.5, 5000))
  })
})

describe('efeitos', () => {
  const light = (ps: { alpha: number }[]) => ps.reduce((sum, p) => sum + p.alpha, 0)

  it('partículas sobem, crescem com a escala, aumentam com a energia e não passam de 120', () => {
    const t = 1000
    const before = particlesAt(layer(), 1, t)
    const after = particlesAt(layer(), 1, t + 16)
    const rising = before.filter((p, i) => after[i]!.y < p.y).length
    expect(rising).toBeGreaterThan(before.length * 0.9)
    expect(before.length).toBeLessThanOrEqual(120)
    expect(particlesAt(layer(), 0.2, t).length).toBeLessThan(before.length)
    expect(light(particlesAt(layer(), 0.2, t))).toBeLessThan(light(before))
    expect(particlesAt(layer({ scale: 90 }), 1, t)[0]!.size).toBeGreaterThan(before[0]!.size)
  })

  it('gradiente e luz crescem com a escala e ganham força com a energia', () => {
    const big = layer({ scale: 90 })
    const small = layer({ scale: 20 })
    expect(gradientAt(big, 0.5, 0).height).toBeGreaterThan(gradientAt(small, 0.5, 0).height)
    expect(lightAt(big, 0.5, 0).radius).toBeGreaterThan(lightAt(small, 0.5, 0).radius)
    expect(gradientAt(big, 0.8, 0).alpha).toBeGreaterThan(gradientAt(big, 0.2, 0).alpha)
    expect(lightAt(big, 0.8, 0).alpha).toBeGreaterThan(lightAt(big, 0.2, 0).alpha)
  })

  it('espectro tem 48 barras do grave ao agudo, que seguem o áudio e a energia', () => {
    const low = Uint8Array.from({ length: 1024 }, (_, i) => (i < 12 ? 200 : 0))
    const bars = spectrumBars(low, 48000, 1)
    expect(bars).toHaveLength(48)
    expect(bars[0]).toBeGreaterThan(0)
    expect(bars[47]).toBe(0)
    expect(spectrumBars(low, 48000, 0.5)[0]).toBeCloseTo(bars[0]! / 2)
    expect(Math.max(...spectrumBars(new Uint8Array(1024), 48000, 1))).toBe(0)
  })

  it.each<[LayerColor, string]>([
    ['amber', '#FFAB03'],
    ['orange', '#FC7F03'],
    ['flame', '#FC3903'],
    ['crimson', '#D1024E'],
    ['plum', '#A6026C'],
  ])('a cor %s é a da paleta do jogo', (color, hex) => {
    expect(layerColor(color)).toBe(hex)
  })
})

describe('leitura da pista sobre os efeitos', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const mix = (over: number[], under: number[], k: number) => over.map((v, i) => v * k + under[i]! * (1 - k))
  const luminance = (color: number[]) => {
    const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const contrast = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi! + 0.05) / (lo! + 0.05)
  }
  const theme = getTheme()
  const surface = mix(rgb(theme.text), rgb(theme.bg), 0.05)

  it.each([
    ['texto', theme.text, 4.5],
    ['letra da tecla', theme.vocalPending, 4.5],
    ['nota', theme.note, 3],
  ])('%s mantém o contraste com âmbar cheio atrás do fundo', (_name, color, min) => {
    expect(EFFECTS_BEHIND_LANE).toBeLessThanOrEqual(0.3)
    expect(contrast(rgb(color), mix(rgb('#FFAB03'), surface, EFFECTS_BEHIND_LANE))).toBeGreaterThanOrEqual(min)
  })
})
