import { checkDuration } from './chart'
import type { ChartError, ParseResult } from './types'

export type AudioState = 'none' | 'loading' | 'ready' | 'error'

export interface SetupInput {
  audio: AudioState
  durationMs: number | null
  chart: ParseResult | null
}

export interface SetupStatus {
  canPlay: boolean
  errors: string[]
}

const formatError = (e: ChartError) => (e.path ? `${e.path}: ${e.message}` : e.message)

export function setupStatus({ audio, durationMs, chart }: SetupInput): SetupStatus {
  const errors: string[] = []
  if (audio === 'error') errors.push('Não foi possível ler este áudio')
  if (chart && !chart.ok) errors.push(...chart.errors.map(formatError))
  if (chart?.ok && durationMs !== null) errors.push(...checkDuration(chart.chart, durationMs).map(formatError))
  const canPlay = audio === 'ready' && durationMs !== null && chart?.ok === true && errors.length === 0
  return { canPlay, errors }
}
