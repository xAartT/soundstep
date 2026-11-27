import { describe, expect, it } from 'vitest'
import { parseChart } from '../chart'
import type { StorageLike } from '../offset'
import type { Tempo } from '../types'
import { draftFromChart } from './draft'
import { exportDraft } from './exporter'
import { draft, line, noteSet, times } from './fixtures'
import { nudgeStep, quantizeLayer, snapperFor } from './grid'
import { NotesPass, VocalPass } from './recording'
import { DRAFT_STORAGE_KEY, loadDraft, saveDraft } from './storage'
import type { Draft } from './types'

const T120: Tempo = { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 }

function withTempo(d: Draft, tempo: Tempo | null = T120, grid: Partial<Draft['grid']> = {}): Draft {
  return { ...d, tempo, grid: { ...d.grid, ...grid } }
}

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = { ...initial }
  return {
    getItem: (k) => (k in data ? data[k]! : null),
    setItem: (k, v) => {
      data[k] = v
    },
  }
}

describe('encaixe por camada', () => {
  it('sem BPM não há encaixe', () => {
    expect(snapperFor(draft(), 'notes')).toBeNull()
  })

  it('com BPM, notas encaixam por padrão e voz não', () => {
    const d = withTempo(draft())
    expect(snapperFor(d, 'notes')?.(140)).toBe(125)
    expect(snapperFor(d, 'vocal')).toBeNull()
  })

  it('respeita a grade escolhida e o interruptor da voz', () => {
    const d = withTempo(draft(), T120, { division: '1/4', snapVocal: true })
    expect(snapperFor(d, 'vocal')?.(300)).toBe(500)
  })

  it.each<[string, boolean, number | null]>([
    ['um passo da grade', false, 125],
    ['um compasso com Shift', true, 2000],
  ])('setas com encaixe andam %s', (_name, shift, expected) => {
    expect(nudgeStep(withTempo(draft()), 'notes', shift)).toBe(expected)
  })

  it('setas sem encaixe não têm passo de grade', () => {
    expect(nudgeStep(draft(), 'notes', false)).toBeNull()
    expect(nudgeStep(withTempo(draft()), 'vocal', false)).toBeNull()
  })
})

describe('gravação com encaixe', () => {
  const snap16 = (t: number) => Math.round(t / 125) * 125

  it('notas gravadas vão para o ponto da grade e duplicatas viram uma', () => {
    const pass = new NotesPass(draft(), 0, snap16)
    expect(pass.press(2, 130)).toBe(true)
    expect(pass.press(2, 110)).toBe(false)
    expect(pass.press(3, 260)).toBe(true)
    expect(noteSet(pass.finish(1000))).toEqual(['2@125', '3@250'])
  })

  it('palavras gravadas encaixam mantendo a ordem', () => {
    const pass = new VocalPass(draft([line(['a', null], ['b', null])]), 0, snap16)
    pass.tap(130)
    pass.tap(180)
    expect(times(pass.finish(1000))).toEqual([[125, 125]])
  })
})

describe('encaixar na grade', () => {
  it('encaixa as notas e junta as que coincidem', () => {
    const d = withTempo(draft([], [
      [1, 130],
      [1, 110],
      [2, 380],
    ]))
    expect(noteSet(quantizeLayer(d, 'notes', 10000))).toEqual(['1@125', '2@375'])
  })

  it('encaixa as palavras mantendo a ordem e limita à duração', () => {
    const d = withTempo(draft([line(['a', 130], ['b', 180], ['c', 9990])]))
    expect(times(quantizeLayer(d, 'vocal', 9995))).toEqual([[125, 125, 9995]])
  })

  it('sem BPM não muda nada', () => {
    const d = draft([], [[1, 130]])
    expect(quantizeLayer(d, 'notes', 10000)).toEqual(d)
  })
})

describe('rascunho com tempo', () => {
  it('importa o tempo do chart', () => {
    const result = parseChart(
      JSON.stringify({ formatVersion: 1, meta: {}, tempo: T120, lines: [], notes: [{ lane: 1, timeMs: 0 }] }),
    )
    if (!result.ok) throw new Error('chart de teste inválido')
    expect(draftFromChart(result.chart).tempo).toEqual(T120)
  })

  it('exporta o tempo quando há BPM e omite sem BPM', () => {
    const d = draft([], [[1, 500]])
    const comTempo = exportDraft(withTempo(d), 5000)
    const semTempo = exportDraft(d, 5000)
    expect(comTempo.ok && JSON.parse(comTempo.json).tempo).toEqual(T120)
    expect(semTempo.ok && 'tempo' in JSON.parse(semTempo.json)).toBe(false)
  })

  it('não exporta a grade nem os interruptores', () => {
    const result = exportDraft(withTempo(draft([], [[1, 500]])), 5000)
    expect(result.ok && 'grid' in JSON.parse(result.json)).toBe(false)
  })

  it('salva e recarrega tempo e grade', () => {
    const storage = memoryStorage()
    const d = withTempo(draft([], [[1, 500]]), T120, { division: '1/8T', snapVocal: true })
    saveDraft(storage, d)
    expect(loadDraft(storage)).toEqual(d)
  })

  it('rascunho salvo antes da grade recebe os padrões em vez de ser descartado', () => {
    const old = { meta: { title: 'T', artist: '', creator: '' }, lines: [], notes: [{ lane: 1, timeMs: 5 }] }
    expect(loadDraft(memoryStorage({ [DRAFT_STORAGE_KEY]: JSON.stringify(old) }))).toEqual({
      ...old,
      tempo: null,
      grid: { division: '1/16', snapNotes: true, snapVocal: false },
    })
  })
})
