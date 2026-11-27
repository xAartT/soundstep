import { initialIndex } from './roll'
import type { Chart, GameInput } from './types'

/** Antecedência: um input atravessa a pista inteira nesse tempo. */
export const LEAD_MS = 1500

/** Posição horizontal de um input de tempo `timeMs` no instante `t`. */
export function laneX(t: number, timeMs: number, hitX: number, rightX: number): number {
  return hitX + ((timeMs - t) / LEAD_MS) * (rightX - hitX)
}

export interface LaneWord {
  text: string
  isInput: boolean
  /** Índice da letra destacada no texto (só na palavra de input); -1 nas outras. */
  keyIndex: number
}

export interface WordGroup {
  /** Input vocal que ancora o grupo. */
  inputId: number
  timeMs: number
  words: LaneWord[]
}

/** Grupos de palavras: cada palavra de input com as sem input que andam junto dela. */
export function groupWords(chart: Chart, inputs: GameInput[]): WordGroup[] {
  const byWord = new Map<string, GameInput>()
  for (const input of inputs) {
    if (input.kind === 'vocal') byWord.set(`${input.lineIndex}:${input.wordIndex}`, input)
  }
  const groups: WordGroup[] = []
  let leading: LaneWord[] = []
  chart.lines.forEach((line, li) =>
    line.words.forEach((word, wi) => {
      const input = byWord.get(`${li}:${wi}`)
      if (input) {
        groups.push({
          inputId: input.id,
          timeMs: input.timeMs,
          words: [...leading, { text: word.text, isInput: true, keyIndex: initialIndex(word.text) }],
        })
        leading = []
        return
      }
      const plain = { text: word.text, isInput: false, keyIndex: -1 }
      const last = groups[groups.length - 1]
      if (last) last.words.push(plain)
      else leading.push(plain)
    }),
  )
  return groups
}

/** Altura (0 = cima, 1 = baixo) de cada grupo, em ordem, pela regra do zigue-zague. */
export function assignRows(spans: { left: number; right: number }[], gapPx = 12): number[] {
  const lastRight = [-Infinity, -Infinity]
  return spans.map((span) => {
    let row: number
    if (span.left >= lastRight[0]! + gapPx) row = 0
    else if (span.left >= lastRight[1]! + gapPx) row = 1
    else row = lastRight[0]! <= lastRight[1]! ? 0 : 1
    lastRight[row] = span.right
    return row
  })
}
