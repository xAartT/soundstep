import type { WordRef } from '../../core/editor/types'
import type { ClipRef } from '../../core/visual/clips'

export type Selection =
  | { kind: 'word'; ref: WordRef }
  | { kind: 'note'; index: number }
  | { kind: 'clip'; ref: ClipRef }

/** O que o arraste muda num trecho de efeito: ele inteiro ou uma borda. */
export type ClipHandle = 'move' | 'start' | 'end'

export function sameSelection(a: Selection | null, b: Selection | null): boolean {
  if (a?.kind === 'word' && b?.kind === 'word') return a.ref.line === b.ref.line && a.ref.word === b.ref.word
  if (a?.kind === 'note' && b?.kind === 'note') return a.index === b.index
  if (a?.kind === 'clip' && b?.kind === 'clip') return a.ref.layer === b.ref.layer && a.ref.clip === b.ref.clip
  return false
}

/** Resolução dos picos da forma de onda. */
export const PEAK_MS = 10
