/** Cursor de reprodução do editor sobre uma fonte em segundos. */
export class Transport {
  private anchorMs = 0
  private anchorSec = 0
  private isPlaying = false

  constructor(
    private readonly nowSec: () => number,
    private readonly durationMs: number,
  ) {}

  play(): void {
    if (this.isPlaying) return
    this.anchorSec = this.nowSec()
    this.isPlaying = true
  }

  pause(): void {
    if (!this.isPlaying) return
    this.anchorMs = this.positionMs()
    this.isPlaying = false
  }

  seek(ms: number): void {
    this.anchorMs = this.clamp(ms)
    this.anchorSec = this.nowSec()
  }

  get playing(): boolean {
    return this.isPlaying
  }

  positionMs(): number {
    if (!this.isPlaying) return this.anchorMs
    return this.clamp(this.anchorMs + (this.nowSec() - this.anchorSec) * 1000)
  }

  private clamp(ms: number): number {
    return Math.min(this.durationMs, Math.max(0, ms))
  }
}

/** `m:ss.mmm` */
export function formatPosition(ms: number): string {
  const total = Math.max(0, Math.round(ms))
  const minutes = Math.floor(total / 60000)
  const seconds = Math.floor((total % 60000) / 1000)
  const millis = total % 1000
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}
