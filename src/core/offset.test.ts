import { describe, expect, it } from 'vitest'
import { judgedTime, loadOffset, OFFSET_STORAGE_KEY, saveOffset, type StorageLike } from './offset'

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = { ...initial }
  return {
    getItem: (k) => (k in data ? data[k]! : null),
    setItem: (k, v) => {
      data[k] = v
    },
  }
}

describe('offset de latência', () => {
  it('desconta o offset do instante bruto do toque', () => {
    expect(judgedTime(1000, 30)).toBe(970)
    expect(judgedTime(1000, -20)).toBe(1020)
  })

  it('vale 0 quando não há offset salvo', () => {
    expect(loadOffset(memoryStorage())).toBe(0)
  })

  it.each(['abc', '12.5', '301', '-301', ''])('vale 0 quando o valor salvo é inválido: "%s"', (raw) => {
    expect(loadOffset(memoryStorage({ [OFFSET_STORAGE_KEY]: raw }))).toBe(0)
  })

  it('salva e recarrega o offset', () => {
    const storage = memoryStorage()
    expect(saveOffset(storage, -42)).toBe(-42)
    expect(loadOffset(storage)).toBe(-42)
  })

  it.each([
    [400, 300],
    [-400, -300],
    [12.6, 13],
  ])('salva %s como inteiro dentro de −300..+300: %s', (value, saved) => {
    const storage = memoryStorage()
    expect(saveOffset(storage, value)).toBe(saved)
    expect(loadOffset(storage)).toBe(saved)
  })
})
