import { describe, expect, it } from 'vitest'
import { initialIndex, rollColumn, rollLabel } from './roll'
import type { GameInput } from './types'

const vocal = (id: number, key: string, timeMs: number): GameInput => ({ id, kind: 'vocal', key, timeMs })
const note = (id: number, key: string, timeMs: number): GameInput => ({ id, kind: 'note', key, timeMs })

describe('colunas do piano roll', () => {
  it.each([
    ['vocal', vocal(1, 'w', 0), 0],
    ['nota 1', note(2, '1', 0), 1],
    ['nota 7', note(3, '7', 0), 7],
  ])('%s vai para a coluna %i', (_name, input, expected) => {
    expect(rollColumn(input)).toBe(expected)
  })

  it.each([
    ['vocal mostra a letra em maiúscula', vocal(1, 'w', 0), 'W'],
    ['nota mostra o número', note(2, '3', 0), '3'],
  ])('%s', (_name, input, expected) => {
    expect(rollLabel(input)).toBe(expected)
  })
})

describe('letra sublinhada no karaokê', () => {
  it.each([
    ['Oh,', 0],
    ["'cause", 1],
    ['Ébrio', 0],
    ['(x2)', 1],
    ['2nd', 1],
    ['...', -1],
    ['2', -1],
  ])('em "%s" é o índice %i', (text, expected) => {
    expect(initialIndex(text)).toBe(expected)
  })
})
