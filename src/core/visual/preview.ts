import { buildInputs } from '../chart'
import type { Draft } from '../editor/types'
import type { GameInput, Tempo, VisualLayer } from '../types'
import { comboLevel, perfectLevel } from './reaction'

/** Inputs com tempo do rascunho, mesmo que ele ainda não possa ser exportado. */
export function draftInputs(draft: Draft): GameInput[] {
  return buildInputs({
    formatVersion: 1,
    meta: {},
    lines: draft.lines.map((line) => ({
      startMs: 0,
      words: line.words.map((w) =>
        w.input && w.timeMs !== null ? { text: w.text, input: true, timeMs: w.timeMs } : { text: w.text, input: false },
      ),
    })),
    notes: draft.notes,
  })
}

/** Níveis de acerto e combo em `tMs` para um jogador que faz Perfect em todos os inputs (em ordem de tempo). */
export function previewLevels(inputs: GameInput[], tMs: number): { hit: number; combo: number } {
  const next = inputs.findIndex((i) => i.timeMs > tMs)
  const done = next === -1 ? inputs.length : next
  const last = inputs[done - 1]
  return { hit: last ? perfectLevel(tMs - last.timeMs) : 0, combo: comboLevel(done) }
}

/** Aviso da camada que reage à batida num rascunho sem BPM, ou null. */
export function beatHint(layer: VisualLayer, tempo: Tempo | null): string | null {
  return layer.reactTo === 'beat' && !tempo ? 'Sem BPM, esta camada não reage à batida' : null
}

/** Aviso da camada que não aparece no instante `tMs`, ou null. */
export function absentHint(layer: VisualLayer, tMs: number): string | null {
  const within = !layer.clips?.length || layer.clips.some((c) => tMs >= c.startMs && tMs < c.endMs)
  return within ? null : 'Não aparece neste ponto da música'
}
