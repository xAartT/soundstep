import { describe, expect, it } from 'vitest'
import { buildInputs, parseChart } from './chart'
import { Judge } from './judge'
import { gameClicks } from './metronome'
import {
  bestAccuracy,
  DEFAULT_TRAINING_SPEED,
  initialRange,
  lapChart,
  lapEndMs,
  NO_LINES_HINT,
  setRangeFrom,
  setRangeTo,
  TRAINING_SPEEDS,
  trainingAvailability,
  trainingLines,
  trainingSection,
} from './training'
import type { Chart, Stats } from './types'

function chartOf(raw: Record<string, unknown>): Chart {
  const result = parseChart(JSON.stringify({ formatVersion: 1, meta: {}, lines: [], notes: [], ...raw }))
  if (!result.ok) throw new Error('chart de teste inválido: ' + JSON.stringify(result.errors))
  return result.chart
}

/** Três linhas: startMs 0, 3600 e 8000; notas no meio e no instrumental. */
const song = chartOf({
  tempo: { bpm: 120, firstBeatMs: 0, beatsPerBar: 4, beatUnit: 4 },
  lines: [
    {
      startMs: 0,
      words: [
        { text: 'Walking', input: true, timeMs: 2000 },
        { text: 'down', input: true, timeMs: 2500 },
      ],
    },
    {
      startMs: 3600,
      words: [
        { text: 'Lights', input: true, timeMs: 4000 },
        { text: 'are', input: false },
        { text: 'on', input: true, timeMs: 4750 },
      ],
    },
    {
      startMs: 8000,
      words: [{ text: 'Tonight', input: true, timeMs: 9000 }],
    },
  ],
  notes: [
    { lane: 1, timeMs: 3000 },
    { lane: 3, timeMs: 6000 },
    { lane: 5, timeMs: 8000 },
  ],
})
const DURATION = 12000

const stats = (accuracy: number): Stats => ({ perfect: 0, good: 0, miss: 0, stray: 0, combo: 0, maxCombo: 0, accuracy })

describe('botão Treinar', () => {
  it('habilita com Jogar habilitado e um chart com linhas', () => {
    expect(trainingAvailability(true, song)).toEqual({ enabled: true, hint: null })
  })

  it('não habilita quando Jogar não habilita', () => {
    expect(trainingAvailability(false, song).enabled).toBe(false)
    expect(trainingAvailability(false, null).enabled).toBe(false)
  })

  it('fica desabilitado com aviso num chart sem linhas de letra', () => {
    const onlyNotes = chartOf({ notes: [{ lane: 2, timeMs: 3000 }] })
    expect(trainingAvailability(true, onlyNotes)).toEqual({ enabled: false, hint: NO_LINES_HINT })
    expect(NO_LINES_HINT).toBe('O treino escolhe trechos pelas linhas da letra')
  })
})

describe('tela de treino', () => {
  it('lista as linhas com número, texto e início em m:ss', () => {
    const long = chartOf({
      lines: [
        { startMs: 0, words: [{ text: 'Hey', input: true, timeMs: 500 }] },
        { startMs: 65400, words: [{ text: 'Oh', input: true, timeMs: 66000 }, { text: 'yeah', input: false }] },
      ],
    })
    expect(trainingLines(long)).toEqual([
      { number: 1, text: 'Hey', start: '0:00' },
      { number: 2, text: 'Oh yeah', start: '1:05' },
    ])
  })

  it('começa da linha 1 até a linha 1, a 70%, entre as velocidades 50, 70, 85 e 100%', () => {
    expect(initialRange()).toEqual({ from: 0, to: 0 })
    expect(DEFAULT_TRAINING_SPEED).toBe(0.7)
    expect([...TRAINING_SPEEDS]).toEqual([0.5, 0.7, 0.85, 1])
  })

  it.each([
    ['inicial depois da final leva a final junto', () => setRangeFrom({ from: 0, to: 1 }, 2), { from: 2, to: 2 }],
    ['inicial antes da final mantém a final', () => setRangeFrom({ from: 1, to: 2 }, 0), { from: 0, to: 2 }],
    ['final antes da inicial leva a inicial junto', () => setRangeTo({ from: 2, to: 2 }, 1), { from: 1, to: 1 }],
    ['final depois da inicial mantém a inicial', () => setRangeTo({ from: 0, to: 0 }, 2), { from: 0, to: 2 }],
  ])('ajusta as linhas escolhidas: %s', (_name, change, expected) => {
    expect(change()).toEqual(expected)
  })
})

describe('trecho', () => {
  it.each([
    ['da linha 2 até a 2', { from: 1, to: 1 }, { fromMs: 3600, toMs: 8000 }],
    ['da linha 2 até a 3 (última, vai ao fim do áudio)', { from: 1, to: 2 }, { fromMs: 3600, toMs: 12000 }],
    ['da linha 1 até a 1', { from: 0, to: 0 }, { fromMs: 0, toMs: 3600 }],
  ])('vai do início da linha inicial ao início da seguinte à final: %s', (_name, range, expected) => {
    expect(trainingSection(song, range, DURATION)).toEqual(expected)
  })

  it('não tem duração quando as linhas estão fora de ordem', () => {
    const shuffled = chartOf({
      lines: [
        { startMs: 5000, words: [{ text: 'B', input: true, timeMs: 5500 }] },
        { startMs: 1000, words: [{ text: 'A', input: true, timeMs: 1500 }] },
      ],
    })
    expect(trainingSection(shuffled, { from: 0, to: 0 }, DURATION)).toBeNull()
  })

  it('conta só as palavras e notas com tempo dentro do trecho', () => {
    const section = trainingSection(song, { from: 1, to: 1 }, DURATION)!
    const inputs = buildInputs(lapChart(song, { from: 1, to: 1 }, section, 1))
    expect(inputs.map((i) => [i.key, i.timeMs])).toEqual([
      ['l', 400],
      ['o', 1150],
      ['3', 2400],
    ])
  })

  it('não conta a palavra de uma linha escolhida que cai fora do trecho', () => {
    const odd = chartOf({
      lines: [
        { startMs: 1000, words: [{ text: 'Early', input: true, timeMs: 500 }, { text: 'Inside', input: true, timeMs: 1500 }] },
        { startMs: 4000, words: [{ text: 'Next', input: true, timeMs: 4500 }] },
      ],
    })
    const section = trainingSection(odd, { from: 0, to: 0 }, DURATION)!
    expect(buildInputs(lapChart(odd, { from: 0, to: 0 }, section, 1)).map((i) => i.key)).toEqual(['i'])
  })
})

describe('velocidade', () => {
  it('leva um input em A + 1000 à linha de acerto 2000 ms depois de A tocar, a 50%', () => {
    const range = { from: 1, to: 1 }
    const section = trainingSection(song, range, DURATION)!
    const inputs = buildInputs(lapChart(song, range, section, 0.5))
    expect(inputs.find((i) => i.key === 'l')!.timeMs).toBe(800)
    expect(inputs.find((i) => i.key === '3')!.timeMs).toBe(4800)
  })

  it('julga em tempo real: a 50%, 80 ms depois do input é Good e 40 ms é Perfect', () => {
    const range = { from: 1, to: 1 }
    const section = trainingSection(song, range, DURATION)!
    const judge = new Judge(buildInputs(lapChart(song, range, section, 0.5)))
    expect(judge.press('l', 800 + 80).judgment).toBe('good')
    expect(judge.press('o', 2300 + 40).judgment).toBe('perfect')
  })

  it('desacelera o metrônomo junto com a música', () => {
    const range = { from: 1, to: 1 }
    const section = trainingSection(song, range, DURATION)!
    const tempo = lapChart(song, range, section, 0.5).tempo
    // Na música os tempos caem a cada 500 ms (4000, 4500…); a 50%, a cada 1000 ms reais depois de A = 3600.
    expect(gameClicks(tempo, 0, 3000).map((c) => c.timeMs)).toEqual([800, 1800, 2800])
  })
})

describe('volta', () => {
  it.each([
    ['termina 100 ms reais depois do fim do trecho, a 100%', { fromMs: 3600, toMs: 8000 }, 1, 4500],
    ['termina 100 ms reais depois do fim do trecho, a 50%', { fromMs: 3600, toMs: 8000 }, 0.5, 8900],
    ['termina no fim do áudio quando o trecho vai até ele', { fromMs: 3600, toMs: 12000 }, 0.5, 16800],
  ])('%s', (_name, section, speed, expected) => {
    expect(lapEndMs(section, speed, DURATION)).toBeCloseTo(expected, 6)
  })
})

describe('resultado das voltas', () => {
  it('mostra a melhor acurácia entre as voltas terminadas', () => {
    expect(bestAccuracy([stats(80), stats(92.5), stats(90)])).toBe(92.5)
  })

  it('não tem melhor acurácia antes da primeira volta terminar', () => {
    expect(bestAccuracy([])).toBeNull()
  })
})
