import { describe, expect, it } from 'vitest'
import { parseChart } from '../chart'
import { draftFromChart } from '../editor/draft'
import { exportDraft, playtestDraft } from '../editor/exporter'
import { draft } from '../editor/fixtures'
import { DRAFT_STORAGE_KEY, loadDraft } from '../editor/storage'
import type { Draft } from '../editor/types'
import { lapChart } from '../training'
import type { Chart, Tempo, VisualClip, VisualLayer } from '../types'
import {
  addClip,
  insertLayer,
  moveClip,
  overloadedAt,
  removeClip,
  resizeClip,
  setClipFade,
  type ClipResult,
  type LayerResult,
} from './clips'
import { layer } from './fixtures'
import { layersForMode } from './preference'
import { absentHint } from './preview'
import { presenceAt } from './reaction'

const DURATION = 60000
const TOO_MANY = 'No máximo 6 camadas ao mesmo tempo'
const NO_ROOM = 'Não cabe um trecho aqui'
const T120: Tempo = { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 }

const clip = (startMs: number, endMs: number, fadeInMs = 300, fadeOutMs = 300): VisualClip => ({ startMs, endMs, fadeInMs, fadeOutMs })
const withClips = (...clips: VisualClip[]) => layer({ clips })
const draftOf = (...layers: VisualLayer[]): Draft => ({ ...draft([], [[1, 1000]]), visual: { layers } })
const whole = (n: number) => Array.from({ length: n }, () => layer())
const parse = (layers: unknown[]) =>
  parseChart(JSON.stringify({ formatVersion: 1, lines: [], notes: [{ lane: 1, timeMs: 1000 }], visual: { layers } }))

/** Trechos da camada 0 depois da edição, ou a mensagem de recusa. */
const clipsAfter = (result: ClipResult | LayerResult) => (result.ok ? result.draft.visual?.layers[0]?.clips : result.message)

describe('trechos no chart', () => {
  it('lê os trechos da camada, inclusive encostados e com corte seco', () => {
    const l = withClips(clip(0, 1000, 0, 0), clip(1000, 1100, 5000, 0))
    const result = parse([l])
    expect(result.ok && result.chart.visual?.layers).toEqual([l])
  })

  it('trata a lista vazia como música toda', () => {
    const result = parse([withClips()])
    const read = result.ok ? result.chart.visual!.layers[0]! : null
    expect(read && 'clips' in read).toBe(false)
    expect(presenceAt(read!, 5000)).toBe(1)
  })

  const path = 'visual.layers[0].clips'
  it.each<[string, unknown, string[]]>([
    ['lista que não é lista', 3, [path]],
    ['trecho que não é objeto', [1], [`${path}[0]`]],
    ['início negativo', [clip(-1, 1000)], [`${path}[0].startMs`]],
    ['menos de 100 ms', [clip(1000, 1099)], [`${path}[0].endMs`]],
    ['entrada acima de 5000', [clip(0, 1000, 5001)], [`${path}[0].fadeInMs`]],
    ['saída negativa', [clip(0, 1000, 0, -1)], [`${path}[0].fadeOutMs`]],
    ['campo ausente', [{ startMs: 0, endMs: 1000, fadeInMs: 0 }], [`${path}[0].fadeOutMs`]],
    ['sobrepostos', [clip(0, 1000), clip(999, 2000)], [`${path}[1]`]],
    ['fora de ordem', [clip(5000, 6000), clip(0, 1000)], [`${path}[1]`]],
    ['vários erros de uma vez', [clip(0, 1000, -1), clip(2000, 2000)], [`${path}[0].fadeInMs`, `${path}[1].endMs`]],
  ])('rejeita e aponta o campo: %s', (_name, clips, paths) => {
    const result = parse([{ ...layer(), clips }])
    expect(result.ok ? [] : result.errors.map((e) => e.path).sort()).toEqual([...paths].sort())
  })

  it('aceita até 16 camadas quando no máximo 6 ficam ativas ao mesmo tempo', () => {
    const spread = (n: number) => Array.from({ length: n }, (_, i) => withClips(clip(i * 1000, (i + 1) * 1000)))
    expect(parse(spread(16)).ok).toBe(true)
    const many = parse(spread(17))
    expect(many.ok ? [] : many.errors.map((e) => e.path)).toEqual(['visual.layers'])
    const crowded = parse([...whole(6), withClips(clip(7000, 8000))])
    expect(crowded.ok ? [] : crowded.errors.map((e) => e.path)).toEqual(['visual.layers'])
    expect(crowded.ok ? '' : crowded.errors[0]!.message).toContain('7000 ms')
  })

  it('mantém os trechos ao abrir, exportar, testar e recarregar, e omite clips sem trechos', () => {
    const layers = [withClips(clip(1000, 3000, 0, 500)), layer()]
    const chart: Chart = { formatVersion: 1, meta: {}, lines: [], notes: [{ lane: 1, timeMs: 1000 }], visual: { layers } }
    const opened = draftFromChart(chart)
    const exported = exportDraft(opened, DURATION)
    const tested = playtestDraft(opened, DURATION)
    const raw = JSON.stringify(opened)
    const loaded = loadDraft({ getItem: (k) => (k === DRAFT_STORAGE_KEY ? raw : null), setItem: () => {} })
    expect(exported.ok && JSON.parse(exported.json).visual.layers).toEqual(layers)
    expect(tested.ok && tested.chart.visual?.layers).toEqual(layers)
    expect(loaded?.visual?.layers).toEqual(layers)
    expect(exported.ok && 'clips' in JSON.parse(exported.json).visual.layers[1]).toBe(false)
  })
})

describe('presença da camada', () => {
  const faded = [clip(1000, 3000, 500, 1000)]
  it.each<[string, VisualClip[] | undefined, number, number]>([
    ['sem trechos', undefined, 123, 1],
    ['antes do trecho', faded, 999, 0],
    ['início da entrada', faded, 1000, 0],
    ['meio da entrada', faded, 1250, 0.5],
    ['cheia', faded, 1800, 1],
    ['saída', faded, 2750, 0.25],
    ['fim do trecho', faded, 3000, 0],
    ['corte seco na entrada', [clip(1000, 3000, 0, 0)], 1000, 1],
    ['corte seco na saída', [clip(1000, 3000, 0, 0)], 2999, 1],
    ['entre dois trechos', [clip(0, 1000), clip(2000, 3000)], 1500, 0],
    ['no segundo trecho', [clip(0, 1000), clip(2000, 3000)], 2500, 1],
    ['entrada e saída maiores que o trecho', [clip(0, 1000, 1000, 1000)], 500, 0.5],
  ])('%s', (_name, clips, t, expected) => {
    expect(presenceAt(layer(clips ? { clips } : {}), t)).toBeCloseTo(expected)
  })

  it('no Modo Treino segue a música desacelerada, e trechos de fora não viram música toda', () => {
    const chart: Chart = {
      formatVersion: 1,
      meta: {},
      visual: { layers: [withClips(clip(11000, 13000, 500, 1000)), withClips(clip(0, 5000)), withClips(clip(30000, 40000))] },
      lines: [{ startMs: 10000, words: [] }],
      notes: [],
    }
    const lap = lapChart(chart, { from: 0, to: 0 }, { fromMs: 10000, toMs: 20000 }, 0.5)
    const at = (i: number, t: number) => presenceAt(lap.visual!.layers[i]!, t)
    expect([1999, 2500, 3600, 5500, 6000].map((t) => at(0, t))).toEqual([0, 0.5, 1, 0.25, 0].map((n) => expect.closeTo(n)))
    for (let t = 0; t < 20000; t += 500) expect([at(1, t), at(2, t)]).toEqual([0, 0])
  })

  it('o modo Reduzidos respeita os trechos', () => {
    const [reduced] = layersForMode({ layers: [withClips(clip(1000, 2000))] }, 'reduced')
    expect([500, 1500].map((t) => presenceAt(reduced!, t))).toEqual([0, 1])
  })

  it('avisa quando a camada não aparece na posição do cursor', () => {
    const l = withClips(clip(1000, 2000))
    expect(absentHint(l, 500)).toBe('Não aparece neste ponto da música')
    expect(absentHint(l, 1500)).toBeNull()
    expect(absentHint(layer(), 500)).toBeNull()
  })
})

describe('limite de camadas ao mesmo tempo', () => {
  it.each<[string, VisualLayer[], number | null]>([
    ['6 na música toda', whole(6), null],
    ['7 na música toda', whole(7), 0],
    ['a sétima só num trecho', [...whole(6), withClips(clip(4000, 5000))], 4000],
    ['trechos que só encostam', [...whole(5), withClips(clip(0, 1000)), withClips(clip(1000, 2000))], null],
    ['trechos que se cruzam', [...whole(5), withClips(clip(0, 1000)), withClips(clip(900, 2000))], 900],
  ])('%s', (_name, layers, expected) => {
    expect(overloadedAt(layers)).toBe(expected)
  })
})

describe('criar trecho', () => {
  it.each<[string, VisualLayer, Tempo | null, number, unknown]>([
    ['4 s sem BPM', layer(), null, 10001, [clip(10001, 14001)]],
    ['4 compassos na grade', layer(), T120, 10040, [clip(10000, 18000)]],
    ['encurtado pelo fim da música', layer(), null, 58000, [clip(58000, 60000)]],
    ['encurtado pelo próximo', withClips(clip(12000, 13000)), null, 10000, [clip(10000, 12000), clip(12000, 13000)]],
    ['depois de outro, em ordem', withClips(clip(0, 1000)), null, 5000, [clip(0, 1000), clip(5000, 9000)]],
    ['encaixe que cairia no anterior', withClips(clip(0, 10050)), T120, 10060, [clip(0, 10050), clip(10050, 18050)]],
    ['dentro de outro', withClips(clip(0, 5000)), null, 2000, NO_ROOM],
    ['sem 100 ms livres', withClips(clip(1050, 5000)), null, 1000, NO_ROOM],
    ['no fim da música', layer(), null, 59950, NO_ROOM],
  ])('%s', (_name, target, tempo, at, expected) => {
    expect(clipsAfter(addClip({ ...draftOf(target), tempo }, 0, at, DURATION))).toEqual(expected)
  })

  it('aponta o trecho criado', () => {
    const result = addClip(draftOf(layer(), withClips(clip(0, 1000))), 1, 5000, DURATION)
    expect(result.ok && result.ref).toEqual({ layer: 1, clip: 1 })
  })
})

describe('ajustar trecho', () => {
  const three = withClips(clip(0, 1000), clip(2000, 3000), clip(5000, 6000))
  const middle = { layer: 0, clip: 1 }
  const around = (start: number, end: number) => [clip(0, 1000), clip(start, end), clip(5000, 6000)]

  it.each<[string, number, number, number]>([
    ['livre', 3000, 3000, 4000],
    ['para no anterior', 200, 1000, 2000],
    ['para no próximo', 9000, 4000, 5000],
  ])('move sem mudar a duração: %s', (_name, to, start, end) => {
    expect(clipsAfter(moveClip(draftOf(three), middle, to, DURATION))).toEqual(around(start, end))
  })

  it('não sai da música ao mover', () => {
    const d = draftOf(withClips(clip(2000, 3000)))
    expect(clipsAfter(moveClip(d, { layer: 0, clip: 0 }, -500, DURATION))).toEqual([clip(0, 1000)])
    expect(clipsAfter(moveClip(d, { layer: 0, clip: 0 }, 90000, DURATION))).toEqual([clip(59000, 60000)])
  })

  it.each<[string, 'start' | 'end', number, number, number]>([
    ['início', 'start', 1500, 1500, 3000],
    ['início para no anterior', 'start', 500, 1000, 3000],
    ['início deixa 100 ms', 'start', 2990, 2900, 3000],
    ['fim', 'end', 3500, 2000, 3500],
    ['fim para no próximo', 'end', 7000, 2000, 5000],
    ['fim deixa 100 ms', 'end', 1000, 2000, 2100],
  ])('estica só um lado: %s', (_name, edge, to, start, end) => {
    expect(clipsAfter(resizeClip(draftOf(three), middle, edge, to, DURATION))).toEqual(around(start, end))
  })

  it('encaixa na grade com BPM, e não encaixa com a opção desligada', () => {
    const d = { ...draftOf(withClips(clip(2000, 3000))), tempo: T120 }
    const off = { ...d, grid: { ...d.grid, snapVisual: false } }
    const ref = { layer: 0, clip: 0 }
    expect(clipsAfter(moveClip(d, ref, 2560, DURATION))).toEqual([clip(2500, 3500)])
    expect(clipsAfter(resizeClip(d, ref, 'end', 3560, DURATION))).toEqual([clip(2000, 3500)])
    expect(clipsAfter(moveClip(off, ref, 2560, DURATION))).toEqual([clip(2560, 3560)])
  })

  it('guarda a opção de encaixe no rascunho salvo', () => {
    const base = draftOf(layer())
    const raw = JSON.stringify({ ...base, grid: { ...base.grid, snapVisual: false } })
    const loaded = loadDraft({ getItem: (k) => (k === DRAFT_STORAGE_KEY ? raw : null), setItem: () => {} })
    expect(loaded?.grid.snapVisual).toBe(false)
  })

  it('ajusta entrada e saída sem mexer no resto', () => {
    const after = setClipFade(draftOf(three), middle, { fadeInMs: 0 })
    expect(after.visual?.layers[0]?.clips).toEqual([clip(0, 1000), clip(2000, 3000, 0, 300), clip(5000, 6000)])
  })

  it('apaga o trecho, e sem nenhum a camada volta à música toda', () => {
    expect(clipsAfter(removeClip(draftOf(three), middle))).toEqual([clip(0, 1000), clip(5000, 6000)])
    const last = removeClip(draftOf(withClips(clip(0, 1000))), { layer: 0, clip: 0 })
    expect(last.ok && 'clips' in last.draft.visual!.layers[0]!).toBe(false)
  })
})

describe('edições que passariam de 6 camadas ao mesmo tempo', () => {
  const busy = (...first: VisualLayer[]) => draftOf(...first, ...whole(5), withClips(clip(10000, 20000)))

  it.each<[string, () => ClipResult | LayerResult]>([
    ['criar', () => addClip(busy(withClips(clip(0, 1000))), 0, 9000, DURATION)],
    ['mover', () => moveClip(busy(withClips(clip(0, 1000))), { layer: 0, clip: 0 }, 12000, DURATION)],
    ['esticar', () => resizeClip(busy(withClips(clip(0, 1000))), { layer: 0, clip: 0 }, 'end', 12000, DURATION)],
    ['apagar o último trecho', () => removeClip(busy(withClips(clip(0, 1000))), { layer: 0, clip: 0 })],
  ])('recusa %s', (_name, edit) => {
    expect(clipsAfter(edit())).toBe(TOO_MANY)
  })

  it('a camada nova nasce num trecho no cursor quando não cabe na música toda', () => {
    const d = draftOf(...whole(5), withClips(clip(10000, 20000)))
    const result = insertLayer(d, 'light', 30000, DURATION)
    expect(result.ok && result.draft.visual?.layers.at(-1)).toMatchObject({ type: 'light', clips: [clip(30000, 34000)] })
    const refused = insertLayer(d, 'light', 12000, DURATION)
    expect(refused.ok ? null : refused.message).toBe(TOO_MANY)
  })
})
