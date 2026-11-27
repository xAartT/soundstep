import { describe, expect, it } from 'vitest'
import { line } from './fixtures'
import { computeLineStarts } from './lines'

describe('computeLineStarts', () => {
  it.each([
    ['primeira linha', [line(['a', 2000], ['b', 2500])], [500]],
    ['logo depois da anterior', [line(['a', 1000], ['b', 3000]), line(['c', 4000])], [0, 3200]],
    ['colada na anterior', [line(['a', 1000], ['b', 3000]), line(['c', 3100])], [0, 3100]],
    ['longe da anterior', [line(['a', 1000], ['b', 3000]), line(['c', 8000])], [0, 6500]],
    ['linha sem tempo', [line(['a', 1000], ['b', 3000]), line(['c', null])], [0, 3200]],
    ['linha sem tempo, nada antes', [line(['a', null])], [0]],
    [
      'usa a última palavra de qualquer linha anterior',
      [line(['a', 1000], ['b', 3000]), line(['x', null]), line(['c', 3300])],
      [0, 3200, 3200],
    ],
    ['ignora palavras sem input', [line(['a', 1000], ['b', 9000, false]), line(['c', 4000])], [0, 2500]],
  ])('%s', (_name, lines, expected) => {
    expect(computeLineStarts(lines)).toEqual(expected)
  })
})
