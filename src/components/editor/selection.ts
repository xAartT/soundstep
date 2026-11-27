import type { WordRef } from '../../core/editor/types'

export type Selection = { kind: 'word'; ref: WordRef } | { kind: 'note'; index: number }

export const sameSelection = (a: Selection | null, b: Selection | null) =>
  a !== null &&
  b !== null &&
  (a.kind === 'word' && b.kind === 'word'
    ? a.ref.line === b.ref.line && a.ref.word === b.ref.word
    : a.kind === 'note' && b.kind === 'note' && a.index === b.index)

/** Resolução dos picos da forma de onda. */
export const PEAK_MS = 10
