import type { Draft, WordRef } from './types'

/** Posições das palavras de input, na ordem da letra. */
export function inputWordRefs(draft: Draft): WordRef[] {
  const refs: WordRef[] = []
  draft.lines.forEach((l, line) =>
    l.words.forEach((w, word) => {
      if (w.input) refs.push({ line, word })
    }),
  )
  return refs
}

export function wordAt(draft: Draft, ref: WordRef) {
  return draft.lines[ref.line]?.words[ref.word]
}

export const sameRef = (a: WordRef, b: WordRef) => a.line === b.line && a.word === b.word
