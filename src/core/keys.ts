import type { GameKey } from './types'

export interface KeyLike {
  key: string
  repeat: boolean
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
}

/** Tecla de jogo correspondente ao evento, ou null se deve ser ignorada. */
export function classifyKey(event: KeyLike): GameKey | null {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return null
  if (/^[a-zA-Z]$/.test(event.key)) return event.key.toLowerCase()
  if (/^[1-7]$/.test(event.key)) return event.key
  return null
}
