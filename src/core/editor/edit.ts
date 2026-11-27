import { updateWord } from './draft'
import { inputWordRefs, sameRef, wordAt } from './refs'
import type { Draft, WordRef } from './types'

export type EditResult = { ok: true; draft: Draft } | { ok: false; message: string }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function hasNote(draft: Draft, lane: number, timeMs: number, except = -1): boolean {
  return draft.notes.some((n, i) => i !== except && n.lane === lane && n.timeMs === timeMs)
}

/** Limites de tempo de uma palavra: vizinhas de input com tempo, ou 0 e a duração. */
function wordBounds(draft: Draft, ref: WordRef, durationMs: number): [number, number] {
  const refs = inputWordRefs(draft)
  const at = refs.findIndex((r) => sameRef(r, ref))
  let lo = 0
  let hi = durationMs
  for (let i = at - 1; i >= 0; i--) {
    const t = wordAt(draft, refs[i]!)?.timeMs ?? null
    if (t !== null) {
      lo = t
      break
    }
  }
  for (let i = at + 1; i < refs.length; i++) {
    const t = wordAt(draft, refs[i]!)?.timeMs ?? null
    if (t !== null) {
      hi = t
      break
    }
  }
  return [lo, hi]
}

export function removeNote(draft: Draft, index: number): Draft {
  return { ...draft, notes: draft.notes.filter((_, i) => i !== index) }
}

/** A palavra fica sem tempo e continua input. */
export function clearWordTime(draft: Draft, ref: WordRef): Draft {
  return updateWord(draft, ref.line, ref.word, (w) => ({ ...w, timeMs: null }))
}

/** Move a palavra, limitada a [0, duração] e às vizinhas com tempo. */
export function moveWord(draft: Draft, ref: WordRef, timeMs: number, durationMs: number): Draft {
  const [lo, hi] = wordBounds(draft, ref, durationMs)
  const t = clamp(clamp(Math.round(timeMs), lo, hi), 0, durationMs)
  return updateWord(draft, ref.line, ref.word, (w) => ({ ...w, timeMs: t }))
}

/** Move a nota, limitada a [0, duração]; recusa duplicata (devolve o rascunho igual). */
export function moveNote(draft: Draft, index: number, timeMs: number, durationMs: number): Draft {
  const note = draft.notes[index]
  if (!note) return draft
  const t = clamp(Math.round(timeMs), 0, durationMs)
  if (hasNote(draft, note.lane, t, index)) return draft
  return { ...draft, notes: draft.notes.map((n, i) => (i === index ? { ...n, timeMs: t } : n)) }
}

/** Muda a coluna da nota; recusa duplicata (devolve o rascunho igual). */
export function setNoteLane(draft: Draft, index: number, lane: number): Draft {
  const note = draft.notes[index]
  if (!note || lane < 1 || lane > 7) return draft
  if (hasNote(draft, lane, note.timeMs, index)) return draft
  return { ...draft, notes: draft.notes.map((n, i) => (i === index ? { ...n, lane } : n)) }
}

export function addNote(draft: Draft, lane: number, timeMs: number): EditResult {
  const t = Math.round(timeMs)
  if (hasNote(draft, lane, t)) return { ok: false, message: `Já existe uma nota na tecla ${lane} em ${t} ms` }
  return { ok: true, draft: { ...draft, notes: [...draft.notes, { lane, timeMs: t }] } }
}

/** Dá à palavra o tempo do cursor, se respeitar a ordem. */
export function markWord(draft: Draft, ref: WordRef, timeMs: number, durationMs: number): EditResult {
  const t = Math.round(timeMs)
  const [lo, hi] = wordBounds(draft, ref, durationMs)
  if (t < lo || t > hi) return { ok: false, message: `Fora de ordem: precisa ficar entre ${lo} ms e ${hi} ms` }
  return { ok: true, draft: updateWord(draft, ref.line, ref.word, (w) => ({ ...w, timeMs: t })) }
}
