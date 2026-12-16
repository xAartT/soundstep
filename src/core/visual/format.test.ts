import { describe, expect, it } from 'vitest'
import { parseChart } from '../chart'
import { draftFromChart } from '../editor/draft'
import { exportDraft, playtestDraft } from '../editor/exporter'
import { draft } from '../editor/fixtures'
import { DRAFT_STORAGE_KEY, loadDraft } from '../editor/storage'
import { layer } from './fixtures'

const parse = (visual?: unknown) =>
  parseChart(JSON.stringify({ formatVersion: 1, lines: [], notes: [{ lane: 1, timeMs: 1000 }], visual }))

describe('visual no chart', () => {
  it('lê as camadas na ordem do arquivo, podendo repetir o tipo', () => {
    const visual = { layers: [layer(), layer({ type: 'light', reactTo: 'beat', color: 'plum' }), layer({ intensity: 0, scale: 100 })] }
    const result = parse(visual)
    expect(result.ok && result.chart.visual).toEqual(visual)
  })

  const without = (field: string) => Object.fromEntries(Object.entries(layer()).filter(([k]) => k !== field))
  it.each<[string, unknown, string[]]>([
    ['visual que não é objeto', 'x', ['visual']],
    ['layers ausente', {}, ['visual.layers']],
    ['mais de 6 camadas', { layers: Array.from({ length: 7 }, () => layer()) }, ['visual.layers']],
    ['camada que não é objeto', { layers: [3] }, ['visual.layers[0]']],
    ['tipo desconhecido', { layers: [{ ...layer(), type: 'glitch' }] }, ['visual.layers[0].type']],
    ['fonte desconhecida', { layers: [{ ...layer(), reactTo: 'x' }] }, ['visual.layers[0].reactTo']],
    ['cor fora da paleta', { layers: [layer(), { ...layer(), color: '#fff' }] }, ['visual.layers[1].color']],
    ['controle acima de 100', { layers: [layer({ speed: 101 })] }, ['visual.layers[0].speed']],
    ['controle negativo', { layers: [layer({ scale: -1 })] }, ['visual.layers[0].scale']],
    ['controle com decimal', { layers: [layer({ opacity: 1.5 })] }, ['visual.layers[0].opacity']],
    ['controle ausente', { layers: [without('sensitivity')] }, ['visual.layers[0].sensitivity']],
    [
      'vários erros de uma vez',
      { layers: [layer({ intensity: 200 }), { ...layer(), type: 'x', color: 'y' }] },
      ['visual.layers[0].intensity', 'visual.layers[1].type', 'visual.layers[1].color'],
    ],
  ])('rejeita o chart e aponta o campo: %s', (_name, visual, paths) => {
    const result = parse(visual)
    expect(result.ok ? [] : result.errors.map((e) => e.path).sort()).toEqual([...paths].sort())
  })
})

describe('visual no rascunho', () => {
  const visual = { layers: [layer(), layer({ type: 'gradient', reactTo: 'none' })] }

  it('traz as camadas do chart aberto', () => {
    const chart = { formatVersion: 1 as const, meta: {}, lines: [], notes: [], visual }
    expect(draftFromChart(chart).visual).toEqual(visual)
  })

  it('leva as camadas para o JSON exportado e para o teste do cursor, e omite visual sem camadas', () => {
    const base = draft([], [[1, 1000]])
    const exported = exportDraft({ ...base, visual }, 5000)
    const tested = playtestDraft({ ...base, visual }, 5000)
    const empty = exportDraft({ ...base, visual: { layers: [] } }, 5000)
    expect(exported.ok && JSON.parse(exported.json).visual).toEqual(visual)
    expect(tested.ok && tested.chart.visual).toEqual(visual)
    expect(empty.ok && 'visual' in JSON.parse(empty.json)).toBe(false)
  })

  it('descarta só o visual inválido de um rascunho salvo e mantém o resto', () => {
    const base = draft([], [[1, 1000]])
    const raw = JSON.stringify({ ...base, visual: { layers: [{ type: 'glitch' }] } })
    const loaded = loadDraft({ getItem: (k) => (k === DRAFT_STORAGE_KEY ? raw : null), setItem: () => {} })
    expect(loaded?.notes).toEqual(base.notes)
    expect(loaded?.visual?.layers ?? []).toEqual([])
  })
})
