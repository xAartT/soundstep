export function computePeaks(samples: ArrayLike<number>, buckets: number): number[] {
  const n = samples.length
  const peaks: number[] = []
  for (let i = 0; i < buckets; i++) {
    const start = Math.floor((i * n) / buckets)
    const end = Math.floor(((i + 1) * n) / buckets)
    let peak = 0
    for (let j = start; j < end; j++) {
      const v = Math.abs(samples[j]!)
      if (v > peak) peak = v
    }
    peaks.push(Math.min(1, peak))
  }
  return peaks
}
