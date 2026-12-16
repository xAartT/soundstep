import type { Chart } from '../types'
import { vocalKeyOf } from '../vocalKey'
import type { Draft, DraftLine, DraftWord, GridSettings } from './types'

export const DEFAULT_GRID: GridSettings = { division: '1/16', snapNotes: true, snapVocal: false }

export function emptyDraft(): Draft {
  return { meta: { title: '', artist: '', creator: '' }, tempo: null, grid: { ...DEFAULT_GRID }, lines: [], notes: [] }
}

/** Rascunho a partir de um chart válido (os startMs são descartados). */
export function draftFromChart(chart: Chart): Draft {
  return {
    meta: {
      title: chart.meta.title ?? '',
      artist: chart.meta.artist ?? '',
      creator: chart.meta.creator ?? '',
    },
    tempo: chart.tempo ? { ...chart.tempo } : null,
    grid: { ...DEFAULT_GRID },
    ...(chart.visual ? { visual: chart.visual } : {}),
    lines: chart.lines.map((line) => ({
      words: line.words.map((w) => ({ text: w.text, input: w.input, timeMs: w.input ? (w.timeMs ?? null) : null })),
    })),
    notes: chart.notes.map((n) => ({ lane: n.lane, timeMs: n.timeMs })),
  }
}

/** Linhas e palavras a partir da letra colada; todas sem tempo. */
export function parseLyrics(text: string): DraftLine[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => ({
      words: l.split(/\s+/).map((t) => ({ text: t, input: vocalKeyOf(t) !== null, timeMs: null })),
    }))
}

/** Troca a letra do rascunho; as notas não mudam. */
export function applyLyrics(draft: Draft, text: string): Draft {
  return { ...draft, lines: parseLyrics(text) }
}

export function hasVocalTimings(draft: Draft): boolean {
  return draft.lines.some((l) => l.words.some((w) => w.timeMs !== null))
}

/** Copia o rascunho trocando uma palavra. */
export function updateWord(draft: Draft, line: number, word: number, change: (w: DraftWord) => DraftWord): Draft {
  return {
    ...draft,
    lines: draft.lines.map((l, i) =>
      i !== line ? l : { words: l.words.map((w, j) => (j === word ? change(w) : w)) },
    ),
  }
}

/** Alterna `input` da palavra; palavra sem letra não muda. */
export function toggleWordInput(draft: Draft, line: number, word: number): Draft {
  const target = draft.lines[line]?.words[word]
  if (!target) return draft
  if (!target.input && vocalKeyOf(target.text) === null) return draft
  return updateWord(draft, line, word, (w) => ({ ...w, input: !w.input }))
}

export function canRecordVocal(draft: Draft): boolean {
  return draft.lines.some((l) => l.words.some((w) => w.input))
}
