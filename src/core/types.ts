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

export type LayerType = 'gradient' | 'spectrum' | 'particles' | 'light'
export type ReactSource = 'none' | 'bass' | 'mid' | 'treble' | 'volume' | 'beat' | 'hit' | 'miss' | 'combo'
export type LayerColor = 'amber' | 'orange' | 'flame' | 'crimson' | 'plum'

/** Trecho da música em que a camada aparece: [startMs, endMs), com entrada e saída suaves (0 = corte seco). */
export interface VisualClip {
  startMs: number
  endMs: number
  fadeInMs: number
  fadeOutMs: number
}

/** Camada de efeito visual; os controles numéricos são inteiros de 0 a 100. */
export interface VisualLayer {
  type: LayerType
  reactTo: ReactSource
  color: LayerColor
  intensity: number
  speed: number
  scale: number
  opacity: number
  sensitivity: number
  /** Em ordem de tempo, sem sobreposição. Ausente = música toda. */
  clips?: VisualClip[]
}

/** Efeitos do mapa; a primeira camada fica mais ao fundo. */
export interface Visual {
  layers: VisualLayer[]
}

export interface Chart {
  formatVersion: 1
  meta: { title?: string; artist?: string; creator?: string }
  tempo?: Tempo
  visual?: Visual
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
