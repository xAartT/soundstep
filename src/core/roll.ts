import type { GameInput } from './types'

/** Coluna do piano roll: 0 = voz, 1–7 = notas. */
export function rollColumn(input: GameInput): number {
  return input.kind === 'vocal' ? 0 : Number(input.key)
}

/** Texto desenhado no input: letra maiúscula (voz) ou número (nota). */
export function rollLabel(input: GameInput): string {
  return input.kind === 'vocal' ? input.key.toUpperCase() : input.key
}

/** Índice, no texto original, da letra que é a tecla vocal; -1 se não houver. */
export function initialIndex(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const base = text[i]!.normalize('NFD').replace(/\p{M}/gu, '')
    if (/^[a-zA-Z]/.test(base)) return i
  }
  return -1
}
