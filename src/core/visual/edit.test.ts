import { describe, expect, it } from 'vitest'
import { draft } from '../editor/fixtures'
import type { Draft } from '../editor/types'
import type { GameInput, VisualLayer } from '../types'
import { insertLayer } from './clips'
import { applyPreset, canAddLayer, moveLayer, removeLayer, updateLayer } from './edit'
import { layer } from './fixtures'
import { VISUAL_PRESETS } from './presets'
import { beatHint, previewLevels } from './preview'

const a = layer({ type: 'gradient' })
const b = layer({ type: 'spectrum' })
const c = layer({ type: 'light' })
const withLayers = (...layers: VisualLayer[]): Draft => ({ ...draft([], [[1, 1000]]), visual: { layers } })

describe('edição das camadas', () => {
  it('adiciona na frente com os valores padrão, também num rascunho sem visual', () => {
    const added = { type: 'light', reactTo: 'volume', color: 'amber', intensity: 50, speed: 50, scale: 50, opacity: 80, sensitivity: 50 }
    const layersAfter = (d: Draft) => {
      const result = insertLayer(d, 'light', 0, 60000)
      return result.ok ? result.draft.visual?.layers : result.message
    }
    expect(layersAfter(withLayers(a))).toEqual([a, added])
    expect(layersAfter(draft())).toEqual([added])
  })

  it('para de adicionar com 16 camadas', () => {
    const many = (n: number) => withLayers(...Array.from({ length: n }, () => a))
    expect(canAddLayer(many(15))).toBe(true)
    expect(canAddLayer(many(16))).toBe(false)
  })

  it.each<[string, (d: Draft) => Draft, VisualLayer[]]>([
    ['remove', (d) => removeLayer(d, 1), [a, c]],
    ['leva para a frente', (d) => moveLayer(d, 0, 2), [b, c, a]],
    ['leva para trás', (d) => moveLayer(d, 2, 0), [c, a, b]],
    ['ajusta um controle', (d) => updateLayer(d, 1, { scale: 90 }), [a, { ...b, scale: 90 }, c]],
    ['aplica um preset no lugar de todas', (d) => applyPreset(d, { name: 'X', layers: [c] }), [c]],
  ])('%s sem alterar o rascunho anterior nem as notas', (_name, change, expected) => {
    const before = withLayers(a, b, c)
    const after = change(before)
    expect(after.visual?.layers).toEqual(expected)
    expect(after.notes).toEqual(before.notes)
    expect(before).toEqual(withLayers(a, b, c))
  })
})

describe('presets', () => {
  const l = (
    type: VisualLayer['type'],
    color: VisualLayer['color'],
    reactTo: VisualLayer['reactTo'],
    [intensity, speed, scale, opacity, sensitivity]: [number, number, number, number, number],
  ): VisualLayer => ({ type, reactTo, color, intensity, speed, scale, opacity, sensitivity })

  it('traz Brasa, Pulso, Espectro e Palco com as camadas definidas', () => {
    expect(VISUAL_PRESETS).toEqual([
      {
        name: 'Brasa',
        layers: [
          l('gradient', 'flame', 'volume', [60, 30, 60, 70, 50]),
          l('particles', 'amber', 'bass', [60, 50, 40, 80, 60]),
        ],
      },
      {
        name: 'Pulso',
        layers: [
          l('gradient', 'plum', 'none', [50, 20, 80, 70, 50]),
          l('light', 'crimson', 'beat', [70, 20, 60, 80, 50]),
        ],
      },
      {
        name: 'Espectro',
        layers: [
          l('gradient', 'plum', 'volume', [50, 30, 50, 60, 50]),
          l('spectrum', 'orange', 'none', [80, 50, 60, 90, 50]),
        ],
      },
      {
        name: 'Palco',
        layers: [
          l('gradient', 'crimson', 'combo', [70, 30, 70, 70, 50]),
          l('particles', 'orange', 'treble', [50, 60, 30, 80, 60]),
          l('light', 'amber', 'hit', [60, 0, 50, 70, 50]),
        ],
      },
    ])
  })
})

describe('prévia', () => {
  it('simula Perfect em todos os inputs até o cursor', () => {
    const inputs: GameInput[] = [1000, 2000, 3000].map((timeMs, id) => ({ id, kind: 'note', key: '1', timeMs }))
    expect(previewLevels(inputs, 900)).toEqual({ hit: 0, combo: 0 })
    expect(previewLevels(inputs, 2150)).toEqual({ hit: expect.closeTo(0.5), combo: expect.closeTo(0.04) })
  })

  it('avisa que a camada não reage à batida só quando falta o BPM', () => {
    const beat = layer({ reactTo: 'beat' })
    const tempo = { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 as const }
    expect(beatHint(beat, null)).toBe('Sem BPM, esta camada não reage à batida')
    expect(beatHint(beat, tempo)).toBeNull()
    expect(beatHint(layer(), null)).toBeNull()
  })
})
