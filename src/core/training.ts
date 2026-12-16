import type { Chart, ChartLine, Stats, VisualLayer } from './types'

export const TRAINING_SPEEDS = [0.5, 0.7, 0.85, 1] as const
export type TrainingSpeed = (typeof TRAINING_SPEEDS)[number]
export const DEFAULT_TRAINING_SPEED: TrainingSpeed = 0.7

export const NO_LINES_HINT = 'O treino escolhe trechos pelas linhas da letra'
export const EMPTY_SECTION_HINT = 'Este trecho não tem duração'

/** Folga em ms reais depois do fim do trecho para julgar o último input. */
export const LAP_TAIL_MS = 100

/** Linhas escolhidas, por índice (0 = primeira linha). */
export interface LineRange {
  from: number
  to: number
}

/** Trecho em ms da música: [fromMs, toMs). */
export interface Section {
  fromMs: number
  toMs: number
}

export interface TrainingLine {
  /** Número exibido, a partir de 1. */
  number: number
  text: string
  /** `startMs` em m:ss. */
  start: string
}

/** Se o botão Treinar habilita e o aviso que mostra. */
export function trainingAvailability(canPlay: boolean, chart: Chart | null): { enabled: boolean; hint: string | null } {
  if (!canPlay || !chart) return { enabled: false, hint: null }
  if (chart.lines.length === 0) return { enabled: false, hint: NO_LINES_HINT }
  return { enabled: true, hint: null }
}

function formatStart(ms: number): string {
  const total = Math.floor(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export function trainingLines(chart: Chart): TrainingLine[] {
  return chart.lines.map((line, i) => ({
    number: i + 1,
    text: line.words.map((w) => w.text).join(' '),
    start: formatStart(line.startMs),
  }))
}

export function initialRange(): LineRange {
  return { from: 0, to: 0 }
}

/** Muda a linha inicial; a final acompanha se ficar antes dela. */
export function setRangeFrom(range: LineRange, from: number): LineRange {
  return { from, to: Math.max(range.to, from) }
}

/** Muda a linha final; a inicial acompanha se ficar depois dela. */
export function setRangeTo(range: LineRange, to: number): LineRange {
  return { from: Math.min(range.from, to), to }
}

/** Trecho das linhas escolhidas, ou null quando ele não tem duração. */
export function trainingSection(chart: Chart, range: LineRange, durationMs: number): Section | null {
  const fromMs = chart.lines[range.from]!.startMs
  const next = chart.lines[range.to + 1]
  const toMs = next ? next.startMs : durationMs
  return toMs > fromMs ? { fromMs, toMs } : null
}

const inSection = (t: number, section: Section) => t >= section.fromMs && t < section.toMs

/**
 * Chart da volta, em ms reais a partir do instante em que `A` toca:
 * só as linhas escolhidas e os inputs do trecho, com os tempos divididos pela velocidade.
 */
export function lapChart(chart: Chart, range: LineRange, section: Section, speed: number): Chart {
  const lap = (t: number) => (t - section.fromMs) / speed
  const lines: ChartLine[] = chart.lines.slice(range.from, range.to + 1).map((line) => ({
    startMs: lap(line.startMs),
    words: line.words.map((word) =>
      word.input && word.timeMs !== undefined && inSection(word.timeMs, section)
        ? { ...word, timeMs: lap(word.timeMs) }
        : { text: word.text, input: false },
    ),
  }))
  const notes = chart.notes.filter((n) => inSection(n.timeMs, section)).map((n) => ({ ...n, timeMs: lap(n.timeMs) }))
  const tempo = chart.tempo && { ...chart.tempo, bpm: chart.tempo.bpm * speed, firstBeatMs: lap(chart.tempo.firstBeatMs) }
  // Todos os trechos continuam, mesmo os de fora da volta: sem nenhum, a camada valeria para a música toda.
  const lapLayer = (layer: VisualLayer): VisualLayer =>
    layer.clips
      ? {
          ...layer,
          clips: layer.clips.map((c) => ({
            startMs: lap(c.startMs),
            endMs: lap(c.endMs),
            fadeInMs: c.fadeInMs / speed,
            fadeOutMs: c.fadeOutMs / speed,
          })),
        }
      : layer
  const visual = chart.visual && { layers: chart.visual.layers.map(lapLayer) }
  return { ...chart, ...(tempo ? { tempo } : {}), ...(visual ? { visual } : {}), lines, notes }
}

/** Fim da volta, em ms reais a partir do instante em que `A` toca. */
export function lapEndMs(section: Section, speed: number, durationMs: number): number {
  return Math.min((section.toMs - section.fromMs) / speed + LAP_TAIL_MS, (durationMs - section.fromMs) / speed)
}

/** Melhor acurácia entre as voltas terminadas, ou null sem voltas. */
export function bestAccuracy(laps: Stats[]): number | null {
  return laps.length ? Math.max(...laps.map((l) => l.accuracy)) : null
}
