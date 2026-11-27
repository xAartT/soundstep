import type { GameInput, GameKey, JudgeEvent, Judgment, Stats } from './types'

const PERFECT_MS = 50
const GOOD_MS = 100

export class Judge {
  private readonly inputs: GameInput[]
  private readonly results = new Map<number, Judgment>()
  private counts = { perfect: 0, good: 0, miss: 0, stray: 0 }
  private combo = 0
  private maxCombo = 0

  constructor(inputs: GameInput[]) {
    this.inputs = [...inputs].sort((a, b) => a.timeMs - b.timeMs || a.id - b.id)
  }

  /** Toque da tecla `key` no instante de jogo `tMs` (já descontado o offset). */
  press(key: GameKey, tMs: number): JudgeEvent {
    const target = this.inputs.find(
      (input) => input.key === key && !this.results.has(input.id) && Math.abs(tMs - input.timeMs) <= GOOD_MS,
    )
    if (!target) {
      this.counts.stray++
      this.combo = 0
      return { judgment: 'stray', inputId: null, key, deltaMs: null }
    }
    const deltaMs = tMs - target.timeMs
    const judgment: Judgment = Math.abs(deltaMs) <= PERFECT_MS ? 'perfect' : 'good'
    this.results.set(target.id, judgment)
    this.counts[judgment]++
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    return { judgment, inputId: target.id, key, deltaMs }
  }

  /** Avança o tempo de jogo; devolve os Miss gerados. */
  advance(tMs: number): JudgeEvent[] {
    return this.missWhere((input) => tMs > input.timeMs + GOOD_MS)
  }

  /** Fim do áudio: inputs restantes viram Miss. */
  finish(): JudgeEvent[] {
    return this.missWhere(() => true)
  }

  judgmentOf(inputId: number): Judgment | null {
    return this.results.get(inputId) ?? null
  }

  stats(): Stats {
    const judged = this.counts.perfect + this.counts.good + this.counts.miss
    const raw = judged === 0 ? 0 : ((this.counts.perfect + this.counts.good * 0.5) / judged) * 100
    return {
      ...this.counts,
      combo: this.combo,
      maxCombo: this.maxCombo,
      accuracy: Math.round(raw * 10) / 10,
    }
  }

  private missWhere(shouldMiss: (input: GameInput) => boolean): JudgeEvent[] {
    const events: JudgeEvent[] = []
    for (const input of this.inputs) {
      if (this.results.has(input.id) || !shouldMiss(input)) continue
      this.results.set(input.id, 'miss')
      this.counts.miss++
      this.combo = 0
      events.push({ judgment: 'miss', inputId: input.id, key: input.key, deltaMs: null })
    }
    return events
  }
}
