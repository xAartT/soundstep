import { inputWordRefs, sameRef, wordAt } from './refs'
import type { Draft, WordRef } from './types'

/** Palavras de input sem tempo, na ordem da letra. */
export function untimedWords(draft: Draft): WordRef[] {
  return inputWordRefs(draft).filter((ref) => wordAt(draft, ref)?.timeMs === null)
}

/** Cursor para continuar a passada vocal na palavra: 1 ms depois da anterior com tempo, ou 0. */
export function resumePoint(draft: Draft, ref: WordRef): number {
  const refs = inputWordRefs(draft)
  const at = refs.findIndex((r) => sameRef(r, ref))
  for (let i = at - 1; i >= 0; i--) {
    const t = wordAt(draft, refs[i]!)?.timeMs ?? null
    if (t !== null) return t + 1
  }
  return 0
}

/** Mensagem da exportação bloqueada por palavras sem tempo. */
export function untimedMessage(draft: Draft, refs: WordRef[]): string {
  const first = refs[0]!
  const text = wordAt(draft, first)?.text ?? ''
  const where = `"${text}" (linha ${first.line + 1})`
  return refs.length === 1
    ? `Falta o tempo de 1 palavra: ${where}.`
    : `Faltam tempos em ${refs.length} palavras, a partir de ${where}.`
}

/** Aviso de quantas palavras ficaram de fora do teste. */
export function skippedNotice(count: number): string {
  return count === 1
    ? '1 palavra sem tempo ficou de fora do teste.'
    : `${count} palavras sem tempo ficaram de fora do teste.`
}
