import type { StorageLike } from '../offset'
import { isValidTempo } from '../tempo'
import type { Tempo } from '../types'
import { parseVisual } from '../visual/format'
import { DEFAULT_GRID } from './draft'
import type { Draft, GridSettings } from './types'

export const DRAFT_STORAGE_KEY = 'soundstep.draft'

/** true se salvou. */
export function saveDraft(storage: StorageLike, draft: Draft): boolean {
  try {
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function readGrid(v: unknown): GridSettings {
  if (!isObj(v)) return { ...DEFAULT_GRID }
  const division = ['1/4', '1/8', '1/16', '1/8T'].includes(v.division as string)
    ? (v.division as GridSettings['division'])
    : DEFAULT_GRID.division
  return {
    division,
    snapNotes: typeof v.snapNotes === 'boolean' ? v.snapNotes : DEFAULT_GRID.snapNotes,
    snapVocal: typeof v.snapVocal === 'boolean' ? v.snapVocal : DEFAULT_GRID.snapVocal,
    ...(typeof v.snapVisual === 'boolean' ? { snapVisual: v.snapVisual } : {}),
  }
}

/** Rascunho sem tempo/grade (salvo antes da grade existir) recebe os padrões; visual inválido é descartado. */
function normalize(v: Obj): Draft | null {
  let tempo: Tempo | null = null
  if (v.tempo !== undefined && v.tempo !== null) {
    if (!isObj(v.tempo) || isValidTempo(v.tempo) !== null) return null
    tempo = v.tempo as unknown as Tempo
  }
  const { visual: rawVisual, ...rest } = v
  const { visual } = parseVisual(rawVisual)
  return { ...(rest as unknown as Draft), tempo, grid: readGrid(v.grid), ...(visual ? { visual } : {}) }
}

function isDraft(v: unknown): v is Obj {
  if (!isObj(v) || !isObj(v.meta) || !Array.isArray(v.lines) || !Array.isArray(v.notes)) return false
  const meta = v.meta
  if (!['title', 'artist', 'creator'].every((k) => typeof meta[k] === 'string')) return false
  const linesOk = v.lines.every(
    (l) =>
      isObj(l) &&
      Array.isArray(l.words) &&
      l.words.every(
        (w) =>
          isObj(w) &&
          typeof w.text === 'string' &&
          typeof w.input === 'boolean' &&
          (w.timeMs === null || (typeof w.timeMs === 'number' && Number.isFinite(w.timeMs))),
      ),
  )
  const notesOk = v.notes.every(
    (n) =>
      isObj(n) &&
      typeof n.lane === 'number' &&
      Number.isInteger(n.lane) &&
      n.lane >= 1 &&
      n.lane <= 7 &&
      typeof n.timeMs === 'number' &&
      Number.isFinite(n.timeMs),
  )
  return linesOk && notesOk
}

/** Rascunho salvo, ou null se não houver ou não puder ser lido. */
export function loadDraft(storage: StorageLike): Draft | null {
  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY)
    if (raw === null) return null
    const data: unknown = JSON.parse(raw)
    return isDraft(data) ? normalize(data) : null
  } catch {
    return null
  }
}
