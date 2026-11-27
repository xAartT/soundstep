const LEAD_IN_MS = 1500

/** Relógio de jogo sobre uma fonte em segundos (ex.: AudioContext.currentTime). */
export class GameClock {
  private startSec = 0
  private fromMs = 0
  private pausedAtSec: number | null = null
  private pausedTotalSec = 0

  constructor(private readonly nowSec: () => number) {}

  /** Inicia o relógio; `fromMs` é a posição do áudio onde o jogo começa. */
  start(fromMs = 0): void {
    this.fromMs = fromMs
    this.startSec = this.nowSec()
    this.pausedAtSec = null
    this.pausedTotalSec = 0
  }

  pause(): void {
    if (this.pausedAtSec === null) this.pausedAtSec = this.nowSec()
  }

  resume(): void {
    if (this.pausedAtSec === null) return
    this.pausedTotalSec += this.nowSec() - this.pausedAtSec
    this.pausedAtSec = null
  }

  get paused(): boolean {
    return this.pausedAtSec !== null
  }

  /** Tempo de jogo em ms (negativo durante a contagem). */
  timeMs(): number {
    const reference = this.pausedAtSec ?? this.nowSec()
    return this.fromMs + (reference - this.startSec - this.pausedTotalSec) * 1000 - LEAD_IN_MS
  }
}

export const LEAD_IN_SEC = LEAD_IN_MS / 1000
