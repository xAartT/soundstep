/** Tecla de jogo normalizada: 'a'..'z' (vocal) ou '1'..'7' (coluna). */
export type GameKey = string

export interface ChartWord {
  text: string
  input: boolean
  timeMs?: number
}

export interface ChartLine {
  startMs: number
  words: ChartWord[]
}

export interface ChartNote {
  lane: number
  timeMs: number
}

/** Andamento constante: BPM em semínimas, compasso 1 em `firstBeatMs`, fórmula `beatsPerBar/beatUnit`. */
export interface Tempo {
  bpm: number
  firstBeatMs: number
  beatsPerBar: number
  beatUnit: 2 | 4 | 8 | 16
}

export interface Chart {
  formatVersion: 1
  meta: { title?: string; artist?: string; creator?: string }
  tempo?: Tempo
  lines: ChartLine[]
  notes: ChartNote[]
}

export interface ChartError {
  /** Caminho do campo, ex.: `lines[2].words[0].timeMs`. */
  path: string
  message: string
}

export type ParseResult =
  | { ok: true; chart: Chart }
  | { ok: false; errors: ChartError[] }

export interface GameInput {
  id: number
  kind: 'vocal' | 'note'
  key: GameKey
  timeMs: number
  /** Só para inputs vocais: posição da palavra no chart. */
  lineIndex?: number
  wordIndex?: number
}

export type Judgment = 'perfect' | 'good' | 'miss' | 'stray'

export interface JudgeEvent {
  judgment: Judgment
  /** null em toque perdido. */
  inputId: number | null
  key: GameKey
  /** t − timeMs; null em miss e toque perdido. */
  deltaMs: number | null
}

export interface Stats {
  perfect: number
  good: number
  miss: number
  stray: number
  combo: number
  maxCombo: number
  /** 0–100, uma casa decimal. */
  accuracy: number
}
