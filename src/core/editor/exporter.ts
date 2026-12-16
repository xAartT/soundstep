import { checkDuration, parseChart } from '../chart'
import type { Chart, ChartError } from '../types'
import { computeLineStarts } from './lines'
import type { Draft, WordRef } from './types'
import { untimedMessage, untimedWords } from './untimed'

export type ExportResult =
  | { ok: true; chart: Chart; json: string; fileName: string }
  | { ok: false; errors: string[]; untimed: WordRef[] }

export type PlaytestResult = { ok: true; chart: Chart; skipped: number } | { ok: false; errors: string[] }

export function slugify(title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'chart'
}

const formatError = (e: ChartError) => (e.path ? `${e.path}: ${e.message}` : e.message)

/** JSON do chart v1. Com `skipUntimed`, palavras de input sem tempo saem como `input: false`. */
function serialize(draft: Draft, skipUntimed: boolean): string {
  const starts = computeLineStarts(draft.lines)
  const data = {
    formatVersion: 1,
    meta: { title: draft.meta.title, artist: draft.meta.artist, creator: draft.meta.creator },
    ...(draft.tempo ? { tempo: draft.tempo } : {}),
    ...(draft.visual?.layers.length ? { visual: draft.visual } : {}),
    lines: draft.lines.map((line, i) => ({
      startMs: starts[i],
      words: line.words.map((w) =>
        !w.input || (skipUntimed && w.timeMs === null)
          ? { text: w.text, input: false }
          : w.timeMs === null
            ? { text: w.text, input: true }
            : { text: w.text, input: true, timeMs: w.timeMs },
      ),
    })),
    notes: [...draft.notes].sort((a, b) => a.timeMs - b.timeMs || a.lane - b.lane),
  }
  return JSON.stringify(data, null, 2)
}

/** Valida o JSON (formato e duração); devolve o chart ou os erros formatados. */
function validate(json: string, durationMs: number): { chart: Chart; errors: [] } | { chart: null; errors: string[] } {
  const parsed = parseChart(json)
  if (!parsed.ok) return { chart: null, errors: parsed.errors.map(formatError) }
  const late = checkDuration(parsed.chart, durationMs)
  if (late.length > 0) return { chart: null, errors: late.map(formatError) }
  return { chart: parsed.chart, errors: [] }
}

export function exportDraft(draft: Draft, durationMs: number): ExportResult {
  const untimed = untimedWords(draft)
  if (untimed.length > 0) {
    // Os outros erros vêm da validação sem as palavras sem tempo; "nenhum input" não se aplica aqui.
    const others = validate(serialize(draft, true), durationMs).errors.filter((e) => !e.startsWith('o chart precisa'))
    return { ok: false, errors: [untimedMessage(draft, untimed), ...others], untimed }
  }
  const json = serialize(draft, false)
  const result = validate(json, durationMs)
  if (!result.chart) return { ok: false, errors: result.errors, untimed: [] }
  return { ok: true, chart: result.chart, json, fileName: `${slugify(draft.meta.title)}.json` }
}

/** Chart para o Testar do cursor: palavras sem tempo ficam de fora (como input: false). */
export function playtestDraft(draft: Draft, durationMs: number): PlaytestResult {
  const result = validate(serialize(draft, true), durationMs)
  if (!result.chart) return { ok: false, errors: result.errors }
  return { ok: true, chart: result.chart, skipped: untimedWords(draft).length }
}
