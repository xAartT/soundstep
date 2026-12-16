import type { LayerColor } from './types'

export interface Theme {
  bg: string
  text: string
  vocalPending: string
  note: string
  timingLine: string
  perfect: string
  good: string
  miss: string
  stray: string
  progressGradient: string[]
}

const PALETTE = ['#FFAB03', '#FC7F03', '#FC3903', '#D1024E', '#A6026C'] as const

const LAYER_COLOR: Record<LayerColor, string> = {
  amber: PALETTE[0],
  orange: PALETTE[1],
  flame: PALETTE[2],
  crimson: PALETTE[3],
  plum: PALETTE[4],
}

const THEME: Theme = {
  bg: '#1A0D16',
  text: '#F5EDE6',
  vocalPending: '#FFAB03',
  note: '#FC7F03',
  timingLine: '#FC3903',
  perfect: '#FFAB03',
  good: '#FC7F03',
  miss: '#D1024E',
  stray: '#A6026C',
  progressGradient: [...PALETTE],
}

export function getTheme(): Theme {
  return { ...THEME, progressGradient: [...THEME.progressGradient] }
}

/** Variáveis CSS do tema, para aplicar no elemento raiz. */
export function themeCssVars(): Record<string, string> {
  const t = getTheme()
  return {
    '--bg': t.bg,
    '--text': t.text,
    '--vocal-pending': t.vocalPending,
    '--note': t.note,
    '--timing-line': t.timingLine,
    '--perfect': t.perfect,
    '--good': t.good,
    '--miss': t.miss,
    '--stray': t.stray,
    '--progress-gradient': `linear-gradient(90deg, ${t.progressGradient.join(', ')})`,
    '--amber': PALETTE[0],
    '--orange': PALETTE[1],
    '--flame': PALETTE[2],
    '--crimson': PALETTE[3],
    '--plum': PALETTE[4],
  }
}

/** Cor da paleta usada por uma camada de efeito. */
export function layerColor(color: LayerColor): string {
  return LAYER_COLOR[color]
}
