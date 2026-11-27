import { describe, expect, it } from 'vitest'
import { classifyKey, type KeyLike } from './keys'

function ev(key: string, extra: Partial<KeyLike> = {}): KeyLike {
  return { key, repeat: false, ctrlKey: false, altKey: false, metaKey: false, ...extra }
}

describe('classifyKey', () => {
  it.each([
    ['a', 'a'],
    ['Z', 'z'],
    ['1', '1'],
    ['7', '7'],
  ])('reconhece a tecla de jogo "%s" como %s', (key, expected) => {
    expect(classifyKey(ev(key))).toBe(expected)
  })

  it('aceita letra com Shift pressionado', () => {
    expect(classifyKey({ ...ev('B'), shiftKey: true } as KeyLike)).toBe('b')
  })

  it.each(['8', '9', '0', 'ç', ' ', 'Escape', 'Enter', 'á'])('ignora a tecla "%s"', (key) => {
    expect(classifyKey(ev(key))).toBeNull()
  })

  it.each<[string, Partial<KeyLike>]>([
    ['repetição automática', { repeat: true }],
    ['Ctrl', { ctrlKey: true }],
    ['Alt', { altKey: true }],
    ['Meta', { metaKey: true }],
  ])('ignora evento com %s', (_name, extra) => {
    expect(classifyKey(ev('a', extra))).toBeNull()
  })
})
