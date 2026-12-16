const WINDOW_MS = 100
/** Intervalo mínimo entre inícios de janela: no máximo 3 flashes por segundo. */
const WINDOW_GAP_MS = 334
const SLOW_RISE_PER_MS = 0.3 / 1000

/** Limite de flashes compartilhado pelas camadas que cobrem áreas grandes. */
export class FlashLimiter {
  private previous: number[] = []
  private lastMs: number | null = null
  private windowStart = -Infinity

  /** Energias permitidas no instante real `nowMs`, uma por camada, na mesma ordem. */
  limit(energies: number[], nowMs: number): number[] {
    // Um quadro atrasado não acumula folga para um salto fora da janela.
    const elapsed = this.lastMs === null ? 0 : Math.min(WINDOW_MS, Math.max(0, nowMs - this.lastMs))
    const ceiling = (i: number) => (this.previous[i] ?? 0) + elapsed * SLOW_RISE_PER_MS
    const wantsFlash = energies.some((e, i) => e > ceiling(i))
    if (wantsFlash && nowMs - this.windowStart >= WINDOW_GAP_MS) this.windowStart = nowMs
    const open = nowMs - this.windowStart < WINDOW_MS
    this.previous = energies.map((e, i) => (open ? e : Math.min(e, ceiling(i))))
    this.lastMs = nowMs
    return this.previous
  }
}
