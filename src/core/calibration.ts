export type CalibrationResult =
  | { ok: true; offsetMs: number }
  | { ok: false; message: string }

const CLICKS = 16
const INTERVAL_MS = 500
const WARMUP = 4
const MAX_DISTANCE_MS = 250
const MIN_TAPS = 8
const LIMIT = 300

/** Instantes (ms) dos cliques do teste de calibração, a partir de 0. */
export function calibrationClicks(): number[] {
  return Array.from({ length: CLICKS }, (_, i) => i * INTERVAL_MS)
}

export function computeCalibration(clicksMs: number[], tapsMs: number[]): CalibrationResult {
  const deviations: number[] = []
  for (const tap of tapsMs) {
    let nearest = -1
    for (let i = 0; i < clicksMs.length; i++) {
      if (nearest === -1 || Math.abs(tap - clicksMs[i]!) < Math.abs(tap - clicksMs[nearest]!)) nearest = i
    }
    if (nearest < WARMUP) continue
    const deviation = tap - clicksMs[nearest]!
    if (Math.abs(deviation) > MAX_DISTANCE_MS) continue
    deviations.push(deviation)
  }
  if (deviations.length < MIN_TAPS) {
    return { ok: false, message: 'Poucos toques válidos, tente de novo' }
  }
  deviations.sort((a, b) => a - b)
  const mid = deviations.length / 2
  const median = deviations.length % 2 === 0 ? (deviations[mid - 1]! + deviations[mid]!) / 2 : deviations[Math.floor(mid)]!
  return { ok: true, offsetMs: Math.min(LIMIT, Math.max(-LIMIT, Math.round(median))) }
}
