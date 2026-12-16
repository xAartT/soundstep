import type { StorageLike } from './core/offset'

let ctx: AudioContext | null = null

/** AudioContext único da aplicação; é o relógio do jogo. */
export function audioContext(): AudioContext {
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  return ctx
}

/** localStorage que nunca lança (modo privado, armazenamento bloqueado). */
export const safeStorage: StorageLike = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // ignora: o valor vale só nesta sessão
    }
  },
}

/** Se o sistema do jogador pede menos movimento. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** Analisador do áudio para os efeitos visuais, ou null se não puder ser criado. */
export function createAnalyser(context: AudioContext): AnalyserNode | null {
  try {
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    return analyser
  } catch {
    return null
  }
}

/** Agenda um clique curto no instante `atSec` do AudioContext. */
export function scheduleClick(context: AudioContext, atSec: number, accent: boolean): OscillatorNode {
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.frequency.value = accent ? 1320 : 880
  gain.gain.setValueAtTime(0.0001, atSec)
  gain.gain.exponentialRampToValueAtTime(0.5, atSec + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, atSec + 0.06)
  osc.connect(gain).connect(context.destination)
  osc.start(atSec)
  osc.stop(atSec + 0.07)
  return osc
}

/** Cancela um clique agendado (sem efeito se ele já tocou). */
export function cancelClick(osc: OscillatorNode): void {
  try {
    osc.stop()
  } catch {
    // já parado
  }
  osc.disconnect()
}

/** localStorage que lança na falha de escrita (para avisar que o rascunho não foi salvo). */
export const reportingStorage: StorageLike = {
  getItem: (key) => safeStorage.getItem(key),
  setItem(key, value) {
    window.localStorage.setItem(key, value)
  },
}

/** Baixa um texto como arquivo. */
export function downloadText(fileName: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  // Alguns navegadores (ex.: Firefox) ignoram o clique em link fora do documento.
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
