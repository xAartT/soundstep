import type { Draft, DraftLine, GridSettings } from './types'

export const DEFAULT_GRID: GridSettings = { division: '1/16', snapNotes: true, snapVocal: false }

/** Linha de teste: cada item é [texto, tempo] (input) ou [texto, tempo, false]. */
export function line(...words: [string, number | null, boolean?][]): DraftLine {
  return { words: words.map(([text, timeMs, input = true]) => ({ text, input, timeMs })) }
}

export function draft(lines: DraftLine[] = [], notes: [number, number][] = []): Draft {
  return {
    meta: { title: '', artist: '', creator: '' },
    tempo: null,
    grid: { ...DEFAULT_GRID },
    lines,
    notes: notes.map(([lane, timeMs]) => ({ lane, timeMs })),
  }
}

export function noteSet(d: Draft): string[] {
  return d.notes.map((n) => `${n.lane}@${n.timeMs}`).sort()
}

export function times(d: Draft): (number | null)[][] {
  return d.lines.map((l) => l.words.map((w) => w.timeMs))
}
