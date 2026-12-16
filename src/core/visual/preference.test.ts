import { describe, expect, it } from 'vitest'
import type { StorageLike } from '../offset'
import { layer } from './fixtures'
import { EFFECTS_STORAGE_KEY, layersForMode, loadEffects, saveEffects, type EffectsMode } from './preference'

function storageWith(value: string | null): StorageLike {
  let current = value
  return { getItem: (k) => (k === EFFECTS_STORAGE_KEY ? current : null), setItem: (_k, v) => void (current = v) }
}

describe('preferência de efeitos', () => {
  it.each<[string | null, boolean, EffectsMode]>([
    ['full', true, 'full'],
    ['reduced', false, 'reduced'],
    ['off', false, 'off'],
    [null, false, 'full'],
    [null, true, 'reduced'],
    ['x', false, 'full'],
    ['x', true, 'reduced'],
  ])('valor salvo %s com menos movimento %s vale %s', (saved, reducedMotion, expected) => {
    expect(loadEffects(storageWith(saved), reducedMotion)).toBe(expected)
  })

  it('salva a escolha, e uma falha ao salvar não interrompe', () => {
    const storage = storageWith(null)
    saveEffects(storage, 'off')
    expect(loadEffects(storage, false)).toBe('off')
    const failing: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(() => saveEffects(failing, 'off')).not.toThrow()
  })
})

describe('camadas da partida', () => {
  const gradient = layer({ type: 'gradient', reactTo: 'combo', speed: 80 })
  const spectrum = layer({ type: 'spectrum' })
  const particles = layer({ speed: 50 })
  const light = layer({ type: 'light' })
  const visual = { layers: [gradient, spectrum, particles, light] }

  it('completos usa todas as camadas e desligados, nenhuma', () => {
    expect(layersForMode(visual, 'full')).toEqual(visual.layers)
    expect(layersForMode(visual, 'off')).toEqual([])
  })

  it('reduzidos mantém só gradiente e partículas, sem reação e com metade da velocidade e da opacidade', () => {
    expect(layersForMode(visual, 'reduced')).toEqual([
      { ...gradient, reactTo: 'none', speed: 40, opacity: 40 },
      { ...particles, reactTo: 'none', speed: 25, opacity: 40 },
    ])
  })

  it('um mapa sem visual não tem efeitos', () => {
    expect(layersForMode(undefined, 'full')).toEqual([])
  })
})
