import { buildInputs } from '../chart'
import type { AudioState } from '../setup'
import type { Chart, GameInput } from '../types'

export function canOpenEditor(audio: AudioState): boolean {
  return audio === 'ready'
}

/** Inputs do teste a partir do cursor: descarta os anteriores. */
export function playtestInputs(chart: Chart, fromMs: number): GameInput[] {
  return buildInputs(chart).filter((input) => input.timeMs >= fromMs)
}
