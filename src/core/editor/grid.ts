import { barMs, snapTime, stepMs } from '../tempo'
import { updateWord } from './draft'
import { inputWordRefs, wordAt } from './refs'
import type { Draft, DraftNote, Layer } from './types'

/** Função de encaixe da camada, ou null se não há BPM ou o encaixe dela está desligado. */
export function snapperFor(draft: Draft, layer: Layer): ((t: number) => number) | null {
  const tempo = draft.tempo
  if (!tempo) return null
  const on = layer === 'notes' ? draft.grid.snapNotes : draft.grid.snapVocal
  if (!on) return null
  const division = draft.grid.division
  return (t: number) => snapTime(t, tempo, division)
}

/** Passo das setas com encaixe: um passo da grade (ou um compasso com Shift); null sem encaixe. */
export function nudgeStep(draft: Draft, layer: Layer, shift: boolean): number | null {
  if (!draft.tempo || !snapperFor(draft, layer)) return null
  return shift ? barMs(draft.tempo) : stepMs(draft.tempo, draft.grid.division)
}

/** Encaixa todos os inputs com tempo da camada; notas que coincidem viram uma. */
export function quantizeLayer(draft: Draft, layer: Layer, durationMs: number): Draft {
  const tempo = draft.tempo
  if (!tempo) return draft
  const snap = (t: number) => Math.min(durationMs, snapTime(t, tempo, draft.grid.division))
  if (layer === 'notes') {
    const notes: DraftNote[] = []
    for (const n of draft.notes) {
      const timeMs = snap(n.timeMs)
      if (!notes.some((m) => m.lane === n.lane && m.timeMs === timeMs)) notes.push({ lane: n.lane, timeMs })
    }
    return { ...draft, notes }
  }
  let result = draft
  let floor = 0
  for (const ref of inputWordRefs(draft)) {
    const t = wordAt(draft, ref)?.timeMs ?? null
    if (t === null) continue
    const time = Math.max(floor, snap(t))
    floor = time
    result = updateWord(result, ref.line, ref.word, (w) => ({ ...w, timeMs: time }))
  }
  return result
}
