import type { History } from '../../core/editor/history'
import type { Draft } from '../../core/editor/types'

/** Estado do editor que sobrevive à ida e volta do Testar do cursor. */
export interface EditorSession {
  history: History<Draft>
  cursorMs: number
  pxPerSec: number
  /** Aviso a mostrar quando o editor voltar a aparecer (ex.: depois do teste). */
  notice?: string
}
