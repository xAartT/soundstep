import { LEAD_IN_SEC } from './clock'
import type { StorageLike } from './offset'
import { barMs, beatMs } from './tempo'
import type { Chart, Tempo } from './types'

export const METRONOME_STORAGE_KEY = 'soundstep.metronome'

export interface Click {
  timeMs: number
  accent: boolean
}

/** Liga ou desliga o metrônomo do jogo conforme o valor salvo. */
export function loadMetronome(storage: StorageLike): boolean {
  try {
    return storage.getItem(METRONOME_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveMetronome(storage: StorageLike, on: boolean): void {
  try {
    storage.setItem(METRONOME_STORAGE_KEY, String(on))
  } catch {
    // Armazenamento indisponível: a escolha vale só nesta sessão.
  }
}

/** Aviso ao lado do interruptor, ou null quando não há o que avisar. */
export function metronomeHint(chart: Chart | null): string | null {
  return chart && !chart.tempo ? 'Este chart não tem BPM' : null
}

/** Cliques do jogo em [fromMs, toMs), com a grade estendida também para antes de 0 ms. */
export function gameClicks(tempo: Tempo | undefined, fromMs: number, toMs: number): Click[] {
  if (!tempo) return []
  const beat = beatMs(tempo)
  const bar = barMs(tempo)
  const perBar = tempo.beatsPerBar
  const out: Click[] = []
  for (let i = Math.ceil((fromMs - tempo.firstBeatMs) / beat - 1e-9); ; i++) {
    const accent = ((i % perBar) + perBar) % perBar === 0
    // No tempo 1, calcula pelo compasso, como a grade do editor.
    const timeMs = accent ? tempo.firstBeatMs + (i / perBar) * bar : tempo.firstBeatMs + i * beat
    if (timeMs >= toMs - 1e-9) break
    out.push({ timeMs, accent })
  }
  return out
}

/** Destino dos cliques: toca um clique num instante do AudioContext e o cancela. */
export interface ClickSink<H> {
  play(atSec: number, accent: boolean): H
  cancel(handle: H): void
}

export interface ClickSchedulerOptions {
  tempo: Tempo | undefined
  /** Posição do áudio onde a partida começa (P). */
  startMs: number
  /** Instante do AudioContext em que a posição `startMs` do áudio é ouvida. */
  audioStartSec: number
  /** Quanto à frente da posição atual os cliques são agendados. */
  lookaheadMs: number
}

/** Agenda os cliques da partida aos poucos, a partir da contagem de entrada. */
export class ClickScheduler<H> {
  private until: number
  private handles: H[] = []
  private stopped = false

  constructor(
    private readonly options: ClickSchedulerOptions,
    private readonly sink: ClickSink<H>,
  ) {
    this.until = options.startMs - LEAD_IN_SEC * 1000
  }

  /** Agenda os cliques ainda não agendados até `positionMs + lookaheadMs`. */
  advance(positionMs: number): void {
    const to = positionMs + this.options.lookaheadMs
    if (this.stopped || to <= this.until) return
    const { tempo, startMs, audioStartSec } = this.options
    for (const click of gameClicks(tempo, this.until, to)) {
      this.handles.push(this.sink.play(audioStartSec + (click.timeMs - startMs) / 1000, click.accent))
    }
    this.until = to
  }

  /** Cancela os cliques agendados; depois disso nada mais é agendado. */
  stop(): void {
    this.stopped = true
    for (const handle of this.handles) this.sink.cancel(handle)
    this.handles = []
  }
}
