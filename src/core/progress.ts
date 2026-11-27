export function progressPercent(tMs: number, durationMs: number): number {
  if (durationMs <= 0) return 0
  return Math.min(100, Math.max(0, (tMs / durationMs) * 100))
}
