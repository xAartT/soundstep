import { describe, expect, it } from 'vitest'
import { parseChart } from './chart'
import {
  ClickScheduler,
  gameClicks,
  loadMetronome,
  METRONOME_STORAGE_KEY,
  metronomeHint,
  saveMetronome,
  type Click,
  type ClickSink,
} from './metronome'
import type { StorageLike } from './offset'
import { metronomeClicks } from './tempo'
import type { Chart, Tempo } from './types'

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k]! : null),
    setItem: (k, v) => {
      data[k] = v
    },
  }
}

const tempo = (bpm: number, firstBeatMs: number, beatsPerBar = 4, beatUnit = 4): Tempo => ({
  bpm,
  firstBeatMs,
  beatsPerBar,
  beatUnit,
})

function chartWith(extra: Record<string, unknown>): Chart {
  const result = parseChart(JSON.stringify({ formatVersion: 1, meta: {}, lines: [], notes: [{ lane: 2, timeMs: 3000 }], ...extra }))
  if (!result.ok) throw new Error('chart de teste inválido')
  return result.chart
}

/** Sink de teste que registra o que foi tocado e cancelado. */
function recordingSink() {
  const played: { id: number; atSec: number; accent: boolean }[] = []
  const cancelled: number[] = []
  let next = 0
  const sink: ClickSink<number> = {
    play(atSec, accent) {
      played.push({ id: next, atSec, accent })
      return next++
    },
    cancel(handle) {
      cancelled.push(handle)
    },
  }
  return { sink, played, cancelled }
}

describe('preferência do metrônomo', () => {
  it('começa desligado quando não há nada salvo', () => {
    expect(loadMetronome(memoryStorage())).toBe(false)
  })

  it.each([true, false])('salva e recarrega a escolha: %s', (on) => {
    const storage = memoryStorage()
    saveMetronome(storage, on)
    expect(loadMetronome(storage)).toBe(on)
  })

  it('salva na chave soundstep.metronome', () => {
    const storage = memoryStorage()
    saveMetronome(storage, true)
    expect(Object.keys(storage.data)).toEqual([METRONOME_STORAGE_KEY])
    expect(METRONOME_STORAGE_KEY).toBe('soundstep.metronome')
  })

  it.each(['', '1', 'yes', 'TRUE', 'on', '{}'])('vale desligado quando o valor salvo é inválido: "%s"', (raw) => {
    expect(loadMetronome(memoryStorage({ [METRONOME_STORAGE_KEY]: raw }))).toBe(false)
  })
})

describe('aviso do interruptor', () => {
  it('avisa quando o chart carregado não tem BPM', () => {
    expect(metronomeHint(chartWith({}))).toBe('Este chart não tem BPM')
  })

  it('não avisa com um chart com BPM nem sem chart', () => {
    expect(metronomeHint(chartWith({ tempo: tempo(120, 0) }))).toBeNull()
    expect(metronomeHint(null)).toBeNull()
  })
})

describe('cliques do jogo', () => {
  it('são os mesmos do metrônomo do editor dentro da música', () => {
    for (const t of [tempo(120, 0), tempo(97.5, 333, 3, 4), tempo(140, 120, 6, 8)]) {
      expect(gameClicks(t, 0, 10000)).toEqual(metronomeClicks(t, 0, 10000))
    }
  })

  it('tocam um clique por tempo, com acento no tempo 1 do compasso', () => {
    expect(gameClicks(tempo(120, 0), 0, 2500)).toEqual<Click[]>([
      { timeMs: 0, accent: true },
      { timeMs: 500, accent: false },
      { timeMs: 1000, accent: false },
      { timeMs: 1500, accent: false },
      { timeMs: 2000, accent: true },
    ])
  })

  it('não existem num chart sem BPM', () => {
    expect(gameClicks(undefined, -1500, 10000)).toEqual([])
  })

  it.each<[string, Tempo, number, Click[]]>([
    [
      '120 BPM 4/4, primeiro tempo em 0',
      tempo(120, 0),
      0,
      [
        { timeMs: -1500, accent: false },
        { timeMs: -1000, accent: false },
        { timeMs: -500, accent: false },
      ],
    ],
    [
      '120 BPM 4/4, primeiro tempo em 250',
      tempo(120, 250),
      0,
      [
        { timeMs: -1250, accent: false },
        { timeMs: -750, accent: false },
        { timeMs: -250, accent: false },
      ],
    ],
    [
      '120 BPM 3/4, acento no compasso antes de 0',
      tempo(120, 0, 3),
      0,
      [
        { timeMs: -1500, accent: true },
        { timeMs: -1000, accent: false },
        { timeMs: -500, accent: false },
      ],
    ],
    [
      '120 BPM 4/4 começando do cursor em 2000',
      tempo(120, 0),
      2000,
      [
        { timeMs: 500, accent: false },
        { timeMs: 1000, accent: false },
        { timeMs: 1500, accent: false },
      ],
    ],
  ])('contam a entrada nos 1500 ms antes do início: %s', (_name, t, startMs, expected) => {
    expect(gameClicks(t, startMs - 1500, startMs)).toEqual(expected)
  })
})

describe('agendamento dos cliques', () => {
  const options = { tempo: tempo(120, 0), startMs: 0, audioStartSec: 10, lookaheadMs: 250 }

  it('agenda cada clique no instante do áudio em que o tempo cai, desde a contagem de entrada', () => {
    const { sink, played } = recordingSink()
    const scheduler = new ClickScheduler(options, sink)
    for (let position = -1500; position <= 1000; position += 100) scheduler.advance(position)
    expect(played.map(({ atSec, accent }) => ({ atSec, accent }))).toEqual([
      { atSec: 8.5, accent: false },
      { atSec: 9, accent: false },
      { atSec: 9.5, accent: false },
      { atSec: 10, accent: true },
      { atSec: 10.5, accent: false },
      { atSec: 11, accent: false },
    ])
  })

  it('agenda a partir da posição inicial no Testar do cursor', () => {
    const { sink, played } = recordingSink()
    const scheduler = new ClickScheduler({ ...options, startMs: 2000 }, sink)
    scheduler.advance(500)
    scheduler.advance(2100)
    expect(played.map((p) => p.atSec)).toEqual([8.5, 9, 9.5, 10])
  })

  it('não agenda o mesmo clique duas vezes', () => {
    const { sink, played } = recordingSink()
    const scheduler = new ClickScheduler(options, sink)
    scheduler.advance(-1500)
    scheduler.advance(-1500)
    scheduler.advance(-1400)
    expect(played).toHaveLength(1)
  })

  it('não agenda nada num chart sem BPM', () => {
    const { sink, played } = recordingSink()
    const scheduler = new ClickScheduler({ ...options, tempo: undefined }, sink)
    scheduler.advance(-1500)
    scheduler.advance(5000)
    expect(played).toEqual([])
  })

  it('ao parar, cancela os cliques agendados e não agenda mais nenhum', () => {
    const { sink, played, cancelled } = recordingSink()
    const scheduler = new ClickScheduler(options, sink)
    scheduler.advance(-1500)
    scheduler.advance(-1000)
    scheduler.stop()
    scheduler.advance(0)
    expect(played).toHaveLength(2)
    expect(cancelled.sort()).toEqual(played.map((p) => p.id))
  })
})
