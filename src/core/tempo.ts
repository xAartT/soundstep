import type { Division } from './editor/types'
import type { Tempo } from './types'

export type GridKind = 'bar' | 'beat' | 'sub'

export interface GridLine {
  timeMs: number
  kind: GridKind
  /** Número do compasso, só em linhas de compasso a partir de firstBeatMs. */
  bar: number | null
}

/** Semínima em ms (o BPM conta semínimas em qualquer fórmula). */
export const quarterMs = (tempo: Tempo): number => 60000 / tempo.bpm
/** Duração de um tempo do compasso (figura 1/beatUnit). */
export const beatMs = (tempo: Tempo): number => (quarterMs(tempo) * 4) / tempo.beatUnit
export const barMs = (tempo: Tempo): number => beatMs(tempo) * tempo.beatsPerBar

const DIVISION_PER_QUARTER: Record<Division, number> = { '1/4': 1, '1/8': 2, '1/16': 4, '1/8T': 3 }
export const stepMs = (tempo: Tempo, division: Division): number => quarterMs(tempo) / DIVISION_PER_QUARTER[division]

/** Ponto da grade mais próximo (empate vai para o mais tardio), em ms inteiro, nunca abaixo de 0. */
export function snapTime(t: number, tempo: Tempo, division: Division): number {
  const step = stepMs(tempo, division)
  const k = Math.round((t - tempo.firstBeatMs) / step)
  return Math.max(0, Math.round(tempo.firstBeatMs + k * step))
}

/** Pontos `first + i × step` dentro de [from, to] e ≥ 0, com o índice i. */
function points(first: number, step: number, fromMs: number, toMs: number): { t: number; i: number }[] {
  const out: { t: number; i: number }[] = []
  const lo = Math.max(0, fromMs)
  for (let i = Math.ceil((lo - first) / step - 1e-9); first + i * step <= toMs + 1e-9; i++) {
    const t = first + i * step
    if (t >= lo - 1e-9) out.push({ t, i })
  }
  return out
}

function mergeLines(tempo: Tempo, subStep: number | null, fromMs: number, toMs: number): GridLine[] {
  const lines = new Map<number, GridLine>()
  const key = (t: number) => Math.round(t * 1000)
  if (subStep !== null) {
    for (const { t } of points(tempo.firstBeatMs, subStep, fromMs, toMs)) lines.set(key(t), { timeMs: t, kind: 'sub', bar: null })
  }
  for (const { t } of points(tempo.firstBeatMs, beatMs(tempo), fromMs, toMs)) lines.set(key(t), { timeMs: t, kind: 'beat', bar: null })
  for (const { t, i } of points(tempo.firstBeatMs, barMs(tempo), fromMs, toMs)) {
    lines.set(key(t), { timeMs: t, kind: 'bar', bar: i >= 0 ? i + 1 : null })
  }
  return [...lines.values()].sort((a, b) => a.timeMs - b.timeMs)
}

/** Linhas de compasso, tempo e subdivisão em [fromMs, toMs]. */
export function gridLines(tempo: Tempo, division: Division, fromMs: number, toMs: number): GridLine[] {
  return mergeLines(tempo, stepMs(tempo, division), fromMs, toMs)
}

const PLAIN_GRID_MS = 500

/** Linhas que descem no piano roll em [fromMs, toMs]: batidas (com tempo) ou a cada 500 ms (sem). */
export function rollGridLines(
  tempo: Tempo | null | undefined,
  fromMs: number,
  toMs: number,
): { timeMs: number; strong: boolean }[] {
  if (tempo) return mergeLines(tempo, null, fromMs, toMs).map((l) => ({ timeMs: l.timeMs, strong: l.kind === 'bar' }))
  const out: { timeMs: number; strong: boolean }[] = []
  for (let t = Math.ceil(Math.max(0, fromMs) / PLAIN_GRID_MS) * PLAIN_GRID_MS; t <= toMs; t += PLAIN_GRID_MS) {
    out.push({ timeMs: t, strong: t % (PLAIN_GRID_MS * 4) === 0 })
  }
  return out
}

/** Cliques do metrônomo em [fromMs, toMs): um por tempo, acento no tempo 1 do compasso. */
export function metronomeClicks(tempo: Tempo, fromMs: number, toMs: number): { timeMs: number; accent: boolean }[] {
  return mergeLines(tempo, null, fromMs, toMs)
    .filter((l) => l.timeMs < toMs - 1e-9)
    .map((l) => ({ timeMs: l.timeMs, accent: l.kind === 'bar' }))
}

const TAP_RESET_MS = 2000
const TAP_MIN = 4

/** BPM pelo tap tempo, ou null com menos de 4 toques seguidos. */
export function tapTempo(tapsMs: number[]): number | null {
  let start = 0
  for (let i = 1; i < tapsMs.length; i++) if (tapsMs[i]! - tapsMs[i - 1]! > TAP_RESET_MS) start = i
  const run = tapsMs.slice(start)
  if (run.length < TAP_MIN) return null
  const intervals = run.slice(1).map((t, i) => t - run[i]!).sort((a, b) => a - b)
  const mid = intervals.length / 2
  const median = intervals.length % 2 === 0 ? (intervals[mid - 1]! + intervals[mid]!) / 2 : intervals[Math.floor(mid)]!
  return Math.round(600000 / median) / 10
}

export type TempoField = 'bpm' | 'firstBeatMs' | 'beatsPerBar' | 'beatUnit'

export type TempoFormResult =
  | { ok: true; tempo: Tempo | null }
  | { ok: false; errors: Partial<Record<TempoField, string>> }

const BEAT_UNITS = [2, 4, 8, 16] as const

export function isValidTempo(value: Record<string, unknown>): string | null {
  const { bpm, firstBeatMs, beatsPerBar, beatUnit } = value
  if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm < 20 || bpm > 400) return 'bpm'
  if (typeof firstBeatMs !== 'number' || !Number.isFinite(firstBeatMs) || firstBeatMs < 0) return 'firstBeatMs'
  if (typeof beatsPerBar !== 'number' || !Number.isInteger(beatsPerBar) || beatsPerBar < 1 || beatsPerBar > 16)
    return 'beatsPerBar'
  if (!BEAT_UNITS.includes(beatUnit as 2)) return 'beatUnit'
  return null
}

export const TEMPO_MESSAGES: Record<TempoField, string> = {
  bpm: 'deve ser um número entre 20 e 400',
  firstBeatMs: 'deve ser um número de ms maior ou igual a 0',
  beatsPerBar: 'deve ser um inteiro de 1 a 16',
  beatUnit: 'deve ser 2, 4, 8 ou 16',
}

/** Lê o painel de tempo. BPM vazio = sem tempo. Aceita vírgula decimal. */
export function parseTempoForm(fields: Record<TempoField, string>): TempoFormResult {
  if (fields.bpm.trim() === '') return { ok: true, tempo: null }
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(',', '.')))
  const candidate = {
    bpm: num(fields.bpm),
    firstBeatMs: fields.firstBeatMs.trim() === '' ? 0 : num(fields.firstBeatMs),
    beatsPerBar: num(fields.beatsPerBar),
    beatUnit: num(fields.beatUnit),
  }
  const errors: Partial<Record<TempoField, string>> = {}
  for (const field of ['bpm', 'firstBeatMs', 'beatsPerBar', 'beatUnit'] as TempoField[]) {
    const probe = { ...candidate }
    // Checa cada campo isoladamente para apontar todos os inválidos.
    for (const other of ['bpm', 'firstBeatMs', 'beatsPerBar', 'beatUnit'] as TempoField[]) {
      if (other !== field) probe[other] = { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 }[other]
    }
    if (isValidTempo(probe) === field) errors[field] = TEMPO_MESSAGES[field]
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, tempo: candidate as Tempo }
}
