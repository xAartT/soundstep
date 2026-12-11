import type { Stats } from '../../core/types'

/** O que a tela de jogo precisa saber de uma volta do treino. */
export interface TrainingLap {
  /** Número da volta atual, a partir de 1. */
  lap: number
  speed: number
  /** Melhor acurácia entre as voltas terminadas. */
  best: number | null
  /** Resultado da volta anterior. */
  previous: Stats | null
}
