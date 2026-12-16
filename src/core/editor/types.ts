import type { Tempo, Visual } from '../types'

export interface DraftWord {
  text: string
  input: boolean
  timeMs: number | null
}

export interface DraftLine {
  words: DraftWord[]
}

export interface DraftNote {
  lane: number
  timeMs: number
}

export type Division = '1/4' | '1/8' | '1/16' | '1/8T'

/** Preferências de encaixe do editor (salvas no rascunho, fora do chart). */
export interface GridSettings {
  division: Division
  snapNotes: boolean
  snapVocal: boolean
  /** Ausente = ligado. */
  snapVisual?: boolean
}

export interface Draft {
  meta: { title: string; artist: string; creator: string }
  /** null = sem BPM: sem grade nem encaixe. */
  tempo: Tempo | null
  grid: GridSettings
  /** Ausente = sem efeitos. */
  visual?: Visual
  lines: DraftLine[]
  notes: DraftNote[]
}

export type Layer = 'notes' | 'vocal'
/** O que pode encaixar na grade. */
export type SnapTarget = Layer | 'visual'

/** Posição de uma palavra no rascunho. */
export interface WordRef {
  line: number
  word: number
}
