import { describe, expect, it } from 'vitest'
import { vocalKeyOf } from './vocalKey'

describe('vocalKeyOf', () => {
  it.each([
    ['Oh,', 'o'],
    ["I'm", 'i'],
    ["'cause", 'c'],
    ['Ébrio', 'e'],
    ['Ção', 'c'],
    ['BY', 'b'],
    ['"lights"', 'l'],
  ])('deriva a tecla da primeira letra sem acento em minúscula: %s → %s', (text, key) => {
    expect(vocalKeyOf(text)).toBe(key)
  })

  it.each(['2', '...', ''])('devolve null quando a palavra não tem letra: "%s"', (text) => {
    expect(vocalKeyOf(text)).toBeNull()
  })
})
