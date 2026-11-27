import type { DraftLine } from './types'

const LEAD_MS = 1500
const GAP_MS = 200

/** startMs calculado de cada linha. */
export function computeLineStarts(lines: DraftLine[]): number[] {
  let lastPrevious: number | null = null
  return lines.map((line) => {
    const timed = line.words.filter((w) => w.input && w.timeMs !== null).map((w) => w.timeMs as number)
    const first = timed[0]
    let start: number
    if (first === undefined) {
      start = lastPrevious === null ? 0 : lastPrevious + GAP_MS
    } else {
      const candidates = [0, first - LEAD_MS]
      if (lastPrevious !== null) candidates.push(Math.min(lastPrevious + GAP_MS, first))
      start = Math.max(...candidates)
      lastPrevious = timed[timed.length - 1]!
    }
    return start
  })
}
