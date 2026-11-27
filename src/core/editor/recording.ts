import { updateWord } from './draft'
import { inputWordRefs, wordAt } from './refs'
import type { Draft, DraftNote, WordRef } from './types'

/** Tempo gravado de um toque: bruto menos offset, arredondado. */
export function recordedTime(rawMs: number, offsetMs: number): number {
  return Math.round(rawMs - offsetMs)
}

export type TapResult = 'assigned' | 'exhausted' | 'ignored'

export class VocalPass {
  private readonly refs: WordRef[]
  private readonly startIndex: number
  private index: number
  private working: Draft
  /** Menor tempo que a próxima palavra pode receber (mantém a ordem com o encaixe). */
  private floor = 0

  constructor(
    private readonly original: Draft,
    private readonly startMs: number,
    private readonly snap: ((t: number) => number) | null = null,
  ) {
    this.refs = inputWordRefs(original)
    const first = this.refs.findIndex((ref) => {
      const t = wordAt(original, ref)?.timeMs ?? null
      return t === null || t >= startMs
    })
    this.startIndex = first === -1 ? this.refs.length : first
    this.index = this.startIndex
    this.working = original
    for (let i = this.startIndex - 1; i >= 0; i--) {
      const t = wordAt(original, this.refs[i]!)?.timeMs ?? null
      if (t !== null) {
        this.floor = t
        break
      }
    }
  }

  /** Palavra que receberá o próximo toque, ou null se acabaram. */
  pointer(): WordRef | null {
    return this.refs[this.index] ?? null
  }

  tap(tMs: number): TapResult {
    if (tMs < this.startMs) return 'ignored'
    const ref = this.refs[this.index]
    if (!ref) return 'exhausted'
    const time = Math.max(this.floor, this.snap ? this.snap(tMs) : tMs)
    this.floor = time
    this.working = updateWord(this.working, ref.line, ref.word, (w) => ({ ...w, timeMs: time }))
    this.index++
    return 'assigned'
  }

  /** Rascunho com os tempos já gravados nesta passada (para mostrar ao vivo). */
  preview(): Draft {
    return this.working
  }

  finish(stopMs: number): Draft {
    let result = this.working
    for (const ref of this.refs.slice(this.index)) {
      const t = wordAt(this.original, ref)?.timeMs ?? null
      if (t !== null && t >= this.startMs && t <= stopMs) {
        result = updateWord(result, ref.line, ref.word, (w) => ({ ...w, timeMs: null }))
      }
    }
    return result
  }
}

export class NotesPass {
  private readonly added: DraftNote[] = []

  constructor(
    private readonly original: Draft,
    private readonly startMs: number,
    private readonly snap: ((t: number) => number) | null = null,
  ) {}

  /** true se a nota foi criada. */
  press(lane: number, tMs: number): boolean {
    if (tMs < this.startMs) return false
    const time = this.snap ? this.snap(tMs) : tMs
    if (this.added.some((n) => n.lane === lane && n.timeMs === time)) return false
    this.added.push({ lane, timeMs: time })
    return true
  }

  preview(): Draft {
    return { ...this.original, notes: [...this.original.notes, ...this.added] }
  }

  finish(stopMs: number): Draft {
    const kept = this.original.notes.filter((n) => n.timeMs < this.startMs || n.timeMs > stopMs)
    return { ...this.original, notes: [...kept, ...this.added] }
  }
}
