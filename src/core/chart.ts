import type { Chart, ChartError, ChartLine, ChartNote, ChartWord, GameInput, ParseResult } from './types'
import { isValidTempo, TEMPO_MESSAGES } from './tempo'
import type { Tempo, Visual } from './types'
import { parseVisual } from './visual/format'
import { vocalKeyOf } from './vocalKey'

type Obj = Record<string, unknown>

function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

const TIME_MESSAGE = 'deve ser um número maior ou igual a 0 (ms)'

export function parseChart(json: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, errors: [{ path: '', message: 'JSON inválido' }] }
  }
  if (!isObject(data)) {
    return { ok: false, errors: [{ path: '', message: 'o chart deve ser um objeto JSON' }] }
  }

  const errors: ChartError[] = []
  const seen = new Map<string, Set<number>>()
  let inputCount = 0

  /** Registra um input e acusa duplicata de mesma tecla no mesmo instante. */
  const register = (key: string, timeMs: number, path: string) => {
    inputCount++
    const times = seen.get(key) ?? new Set<number>()
    if (times.has(timeMs)) {
      errors.push({ path, message: `já existe um input da tecla "${key}" em ${timeMs} ms` })
    }
    times.add(timeMs)
    seen.set(key, times)
  }

  if (data.formatVersion !== 1) {
    errors.push({ path: 'formatVersion', message: 'deve ser 1' })
  }

  const meta = isObject(data.meta) ? data.meta : {}

  let tempo: Tempo | undefined
  if (data.tempo !== undefined) {
    if (!isObject(data.tempo)) {
      errors.push({ path: 'tempo', message: 'deve ser um objeto com bpm, firstBeatMs, beatsPerBar e beatUnit' })
    } else {
      const raw = data.tempo
      const fields = ['bpm', 'firstBeatMs', 'beatsPerBar', 'beatUnit'] as const
      const defaults = { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 }
      const bad = fields.filter((f) => isValidTempo({ ...defaults, [f]: raw[f] }) === f)
      for (const f of bad) errors.push({ path: `tempo.${f}`, message: TEMPO_MESSAGES[f] })
      if (bad.length === 0) {
        tempo = {
          bpm: raw.bpm as number,
          firstBeatMs: raw.firstBeatMs as number,
          beatsPerBar: raw.beatsPerBar as number,
          beatUnit: raw.beatUnit as Tempo['beatUnit'],
        }
      }
    }
  }

  let visual: Visual | null = null
  if (data.visual !== undefined) {
    const parsed = parseVisual(data.visual)
    errors.push(...parsed.errors)
    visual = parsed.visual
  }

  const lines: ChartLine[] = []
  const notes: ChartNote[] = []

  if (!Array.isArray(data.lines)) {
    errors.push({ path: 'lines', message: 'obrigatório e deve ser uma lista' })
  } else {
    data.lines.forEach((rawLine, i) => {
      const linePath = `lines[${i}]`
      if (!isObject(rawLine)) {
        errors.push({ path: linePath, message: 'deve ser um objeto' })
        return
      }
      if (!isTime(rawLine.startMs)) {
        errors.push({ path: `${linePath}.startMs`, message: TIME_MESSAGE })
      }
      const words: ChartWord[] = []
      if (!Array.isArray(rawLine.words)) {
        errors.push({ path: `${linePath}.words`, message: 'obrigatório e deve ser uma lista' })
      } else {
        rawLine.words.forEach((rawWord, j) => {
          const wordPath = `${linePath}.words[${j}]`
          if (!isObject(rawWord)) {
            errors.push({ path: wordPath, message: 'deve ser um objeto' })
            return
          }
          const text = typeof rawWord.text === 'string' ? rawWord.text : null
          if (text === null) {
            errors.push({ path: `${wordPath}.text`, message: 'obrigatório e deve ser texto' })
          }
          if (typeof rawWord.input !== 'boolean') {
            errors.push({ path: `${wordPath}.input`, message: 'deve ser true ou false' })
            return
          }
          if (!rawWord.input) {
            words.push({ text: text ?? '', input: false })
            return
          }
          const key = text === null ? null : vocalKeyOf(text)
          if (text !== null && key === null) {
            errors.push({ path: `${wordPath}.text`, message: 'palavra de input precisa ter ao menos uma letra' })
          }
          if (!isTime(rawWord.timeMs)) {
            errors.push({ path: `${wordPath}.timeMs`, message: TIME_MESSAGE })
          } else if (key !== null) {
            register(key, rawWord.timeMs, wordPath)
          }
          words.push({ text: text ?? '', input: true, timeMs: isTime(rawWord.timeMs) ? rawWord.timeMs : 0 })
        })
      }
      lines.push({ startMs: isTime(rawLine.startMs) ? rawLine.startMs : 0, words })
    })
  }

  if (!Array.isArray(data.notes)) {
    errors.push({ path: 'notes', message: 'obrigatório e deve ser uma lista' })
  } else {
    data.notes.forEach((rawNote, k) => {
      const notePath = `notes[${k}]`
      if (!isObject(rawNote)) {
        errors.push({ path: notePath, message: 'deve ser um objeto' })
        return
      }
      const lane = rawNote.lane
      const laneOk = typeof lane === 'number' && Number.isInteger(lane) && lane >= 1 && lane <= 7
      if (!laneOk) {
        errors.push({ path: `${notePath}.lane`, message: 'deve ser um inteiro de 1 a 7' })
      }
      if (!isTime(rawNote.timeMs)) {
        errors.push({ path: `${notePath}.timeMs`, message: TIME_MESSAGE })
      } else if (laneOk) {
        register(String(lane), rawNote.timeMs, notePath)
      }
      notes.push({ lane: laneOk ? (lane as number) : 1, timeMs: isTime(rawNote.timeMs) ? rawNote.timeMs : 0 })
    })
  }

  if (errors.length === 0 && inputCount === 0) {
    errors.push({ path: '', message: 'o chart precisa ter ao menos um input (palavra ou nota)' })
  }

  if (errors.length > 0) return { ok: false, errors }

  return {
    ok: true,
    chart: {
      formatVersion: 1,
      meta: {
        title: typeof meta.title === 'string' ? meta.title : undefined,
        artist: typeof meta.artist === 'string' ? meta.artist : undefined,
        creator: typeof meta.creator === 'string' ? meta.creator : undefined,
      },
      ...(tempo ? { tempo } : {}),
      ...(visual ? { visual } : {}),
      lines,
      notes,
    },
  }
}

/** Erros de inputs posteriores ao fim do áudio. */
export function checkDuration(chart: Chart, durationMs: number): ChartError[] {
  const errors: ChartError[] = []
  const message = `depois do fim do áudio (${Math.round(durationMs)} ms)`
  chart.lines.forEach((line, i) =>
    line.words.forEach((word, j) => {
      if (word.input && (word.timeMs ?? 0) > durationMs) {
        errors.push({ path: `lines[${i}].words[${j}].timeMs`, message })
      }
    }),
  )
  chart.notes.forEach((note, k) => {
    if (note.timeMs > durationMs) errors.push({ path: `notes[${k}].timeMs`, message })
  })
  return errors
}

/** Lista plana de inputs (vocais e notas) de um chart válido, em ordem de tempo. */
export function buildInputs(chart: Chart): GameInput[] {
  const inputs: GameInput[] = []
  let id = 0
  chart.lines.forEach((line, lineIndex) =>
    line.words.forEach((word, wordIndex) => {
      const key = word.input ? vocalKeyOf(word.text) : null
      if (key !== null && word.timeMs !== undefined) {
        inputs.push({ id: id++, kind: 'vocal', key, timeMs: word.timeMs, lineIndex, wordIndex })
      }
    }),
  )
  for (const note of chart.notes) {
    inputs.push({ id: id++, kind: 'note', key: String(note.lane), timeMs: note.timeMs })
  }
  return inputs.sort((a, b) => a.timeMs - b.timeMs || a.id - b.id)
}
