import { describe, expect, it } from 'vitest'
import { parseChart } from './chart'
import { setupStatus } from './setup'

const chartJson = JSON.stringify({
  formatVersion: 1,
  meta: {},
  lines: [],
  notes: [{ lane: 2, timeMs: 3000 }],
})

describe('setupStatus', () => {
  it('habilita Jogar com áudio pronto e chart válido dentro da duração', () => {
    const status = setupStatus({ audio: 'ready', durationMs: 5000, chart: parseChart(chartJson) })
    expect(status).toEqual({ canPlay: true, errors: [] })
  })

  it.each([
    ['sem áudio', 'none' as const],
    ['com áudio ainda carregando', 'loading' as const],
  ])('não habilita Jogar %s', (_name, audio) => {
    expect(setupStatus({ audio, durationMs: null, chart: parseChart(chartJson) }).canPlay).toBe(false)
  })

  it('não habilita Jogar sem chart', () => {
    expect(setupStatus({ audio: 'ready', durationMs: 5000, chart: null }).canPlay).toBe(false)
  })

  it('mostra mensagem e bloqueia quando o áudio não pode ser lido', () => {
    const status = setupStatus({ audio: 'error', durationMs: null, chart: parseChart(chartJson) })
    expect(status.canPlay).toBe(false)
    expect(status.errors).toContain('Não foi possível ler este áudio')
  })

  it('lista os erros do chart com o caminho do campo e bloqueia', () => {
    const bad = JSON.stringify({ formatVersion: 1, meta: {}, lines: [], notes: [{ lane: 9, timeMs: 10 }] })
    const status = setupStatus({ audio: 'ready', durationMs: 5000, chart: parseChart(bad) })
    expect(status.canPlay).toBe(false)
    expect(status.errors.some((e) => e.includes('notes[0].lane'))).toBe(true)
  })

  it('bloqueia quando há input depois do fim do áudio', () => {
    const status = setupStatus({ audio: 'ready', durationMs: 2000, chart: parseChart(chartJson) })
    expect(status.canPlay).toBe(false)
    expect(status.errors.some((e) => e.includes('notes[0].timeMs'))).toBe(true)
  })
})
