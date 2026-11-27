export const OFFSET_STORAGE_KEY = 'soundstep.offsetMs'
const LIMIT = 300

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function clampOffset(value: number): number {
  return Math.min(LIMIT, Math.max(-LIMIT, Math.round(value)))
}

export function loadOffset(storage: StorageLike): number {
  let raw: string | null
  try {
    raw = storage.getItem(OFFSET_STORAGE_KEY)
  } catch {
    return 0
  }
  if (raw === null || !/^-?\d+$/.test(raw)) return 0
  const value = Number(raw)
  return Math.abs(value) <= LIMIT ? value : 0
}

/** Salva o offset e devolve o valor efetivamente salvo. */
export function saveOffset(storage: StorageLike, offsetMs: number): number {
  const value = clampOffset(offsetMs)
  try {
    storage.setItem(OFFSET_STORAGE_KEY, String(value))
  } catch {
    // Armazenamento indisponível: o offset vale só nesta sessão.
  }
  return value
}

/** Instante de jogo usado no julgamento de um toque. */
export function judgedTime(rawMs: number, offsetMs: number): number {
  return rawMs - offsetMs
}
