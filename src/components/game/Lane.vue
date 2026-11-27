<script setup lang="ts">
import { ref } from 'vue'
import { assignRows, laneX, LEAD_MS, type WordGroup } from '../../core/lane'
import { rollColumn } from '../../core/roll'
import { rollGridLines } from '../../core/tempo'
import { getTheme } from '../../core/theme'
import type { GameInput, Judgment, Tempo } from '../../core/types'

export interface LaneFrame {
  /** Tempo de jogo (já descontado o offset). */
  t: number
  /** Notas em ordem de tempo. */
  notes: GameInput[]
  /** Grupos de palavras em ordem de tempo. */
  groups: WordGroup[]
  judgmentOf: (id: number) => Judgment | null
  /** Linhas apertadas: 0 = letra, 1–7 = notas. */
  pressed: ReadonlySet<number>
  pressedLetter: string | null
  flashes: ReadonlyMap<number, { judgment: Judgment; at: number }>
  tempo?: Tempo
}

const NOTE_NAMES = ['', 'C', 'D', 'E', 'F', 'G', 'A', 'B']
const PILL_W = 28
const FLASH_MS = 240
const TEXT_FONT = '"Atkinson Hyperlegible", system-ui, sans-serif'

const theme = getTheme()
const canvas = ref<HTMLCanvasElement>()

/** Medidas dos grupos (dependem só da fonte); recalculadas quando o tamanho muda. */
interface GroupLayout {
  pieces: { text: string; x: number; key: boolean; input: boolean }[]
  /** Distância do início do grupo ao centro da letra destacada. */
  anchor: number
  width: number
  row: number
}
let cache: { groups: WordGroup[]; font: string; span: number; layouts: GroupLayout[] } | null = null

function layoutGroups(g: CanvasRenderingContext2D, groups: WordGroup[], font: string, pxPerMs: number): GroupLayout[] {
  if (cache && cache.groups === groups && cache.font === font && cache.span === pxPerMs) return cache.layouts
  g.font = font
  const space = g.measureText(' ').width
  const layouts: GroupLayout[] = groups.map((group) => {
    const pieces: GroupLayout['pieces'] = []
    let x = 0
    let anchor = 0
    group.words.forEach((word, i) => {
      if (i > 0) x += space
      if (word.isInput && word.keyIndex >= 0) {
        const before = word.text.slice(0, word.keyIndex)
        const key = word.text[word.keyIndex]!
        const after = word.text.slice(word.keyIndex + 1)
        pieces.push({ text: before, x, key: false, input: true })
        const keyX = x + g.measureText(before).width
        const keyW = g.measureText(key).width
        anchor = keyX + keyW / 2
        pieces.push({ text: key, x: keyX, key: true, input: true })
        pieces.push({ text: after, x: keyX + keyW, key: false, input: true })
        x = keyX + keyW + g.measureText(after).width
      } else {
        pieces.push({ text: word.text, x, key: false, input: word.isInput })
        x += g.measureText(word.text).width
      }
    })
    return { pieces, anchor, width: x, row: 0 }
  })
  // Zigue-zague: posições relativas em px (a velocidade é constante, então não mudam com o tempo).
  const rows = assignRows(
    groups.map((group, i) => {
      const left = group.timeMs * pxPerMs - layouts[i]!.anchor
      return { left, right: left + layouts[i]!.width }
    }),
  )
  rows.forEach((row, i) => (layouts[i]!.row = row))
  cache = { groups, font, span: pxPerMs, layouts }
  return layouts
}

function draw(frame: LaneFrame) {
  const el = canvas.value
  const g = el?.getContext('2d')
  if (!el || !g) return
  const dpr = window.devicePixelRatio || 1
  // Tamanho real na tela (pode ser fracionário com zoom do sistema): a escala
  // usa a razão exata entre pixels do canvas e da tela, para o texto não borrar.
  const rect = el.getBoundingClientRect()
  const w = rect.width
  const h = rect.height
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr)
    el.height = Math.round(h * dpr)
  }
  g.setTransform(el.width / w, 0, 0, el.height / h, 0, 0)
  g.clearRect(0, 0, w, h)

  const keyW = Math.min(84, Math.max(60, w * 0.08))
  const hitX = keyW + 6
  const rightX = w
  const lyricH = Math.min(230, Math.max(110, h * 0.38))
  const noteH = (h - lyricH) / 7
  // Como num piano roll, o agudo fica em cima: tecla 7 (B) logo abaixo da letra, 1 (C) embaixo.
  const rowY = (row: number) => (row === 0 ? 0 : lyricH + (7 - row) * noteH)
  const rowH = (row: number) => (row === 0 ? lyricH : noteH)
  const { t } = frame
  const clock = performance.now()
  const pxPerMs = (rightX - hitX) / LEAD_MS

  // Fundo das linhas: a da letra em âmbar suave, as de nota alternadas.
  for (let row = 0; row <= 7; row++) {
    g.globalAlpha = row === 0 ? 0.06 : row % 2 ? 0.015 : 0.035
    g.fillStyle = row === 0 ? theme.vocalPending : theme.text
    g.fillRect(hitX, rowY(row), w - hitX, rowH(row))
    if (frame.pressed.has(row)) {
      g.globalAlpha = 0.1
      g.fillStyle = row === 0 ? theme.vocalPending : theme.note
      g.fillRect(hitX, rowY(row), w - hitX, rowH(row))
    }
  }
  g.globalAlpha = 0.25
  g.fillStyle = theme.vocalPending
  g.fillRect(hitX, lyricH - 1, w - hitX, 2)

  g.save()
  g.beginPath()
  g.rect(hitX, 0, w - hitX, h)
  g.clip()

  // Grade vertical: batidas e compassos (com tempo) ou a cada 500 ms.
  g.fillStyle = theme.text
  for (const line of rollGridLines(frame.tempo, t - 200, t + LEAD_MS)) {
    const x = laneX(t, line.timeMs, hitX, rightX)
    g.globalAlpha = line.strong ? 0.13 : 0.05
    g.fillRect(Math.round(x), 0, line.strong ? 2 : 1, h)
  }

  // Notas: pílulas centradas no tempo, na linha da tecla.
  g.fillStyle = theme.note
  g.shadowColor = theme.note
  for (const note of frame.notes) {
    const judgment = frame.judgmentOf(note.id)
    if (judgment === 'perfect' || judgment === 'good') continue
    const x = laneX(t, note.timeMs, hitX, rightX)
    if (x - PILL_W > w) break // em ordem de tempo: as próximas estão ainda mais à direita
    if (x + PILL_W < hitX) continue
    const row = rollColumn(note)
    g.globalAlpha = judgment === 'miss' ? 0.2 : 1
    g.shadowBlur = judgment === 'miss' ? 0 : 10
    g.beginPath()
    g.roundRect(x - PILL_W / 2, rowY(row) + 4, PILL_W, noteH - 8, Math.min(10, (noteH - 8) / 2))
    g.fill()
  }
  g.shadowBlur = 0

  // Palavras: brancas, só a letra da tecla destacada; zigue-zague em duas alturas.
  const fontSize = Math.round(Math.min(44, Math.max(20, lyricH * 0.24)))
  const font = `700 ${fontSize}px ${TEXT_FONT}`
  const layouts = layoutGroups(g, frame.groups, font, pxPerMs)
  g.font = font
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  frame.groups.forEach((group, i) => {
    const layout = layouts[i]!
    const left = laneX(t, group.timeMs, hitX, rightX) - layout.anchor
    if (left > w || left + layout.width < hitX) return
    const judgment = frame.judgmentOf(group.inputId)
    const y = layout.row === 0 ? lyricH * 0.3 : lyricH * 0.72
    const hit = judgment === 'perfect' || judgment === 'good'
    for (const piece of layout.pieces) {
      if (!piece.text) continue
      let color: string = theme.text
      let alpha = piece.input ? 1 : 0.5
      if (piece.key) color = hit ? theme[judgment!] : theme.vocalPending
      if (judgment === 'miss') {
        color = theme.miss
        alpha = 0.55
      } else if (hit) alpha *= 0.35
      if (piece.key && hit) alpha = 0.8
      g.globalAlpha = alpha
      g.fillStyle = color
      g.fillText(piece.text, left + piece.x, y)
    }
  })
  g.restore()
  g.globalAlpha = 1

  // Linha de acerto.
  g.fillStyle = theme.timingLine
  g.shadowColor = theme.timingLine
  g.shadowBlur = 14
  g.fillRect(hitX - 2, 0, 3, h)
  g.shadowBlur = 0

  // Coluna de teclas.
  g.textBaseline = 'alphabetic'
  g.textAlign = 'center'
  for (let row = 0; row <= 7; row++) {
    const pressed = frame.pressed.has(row)
    const y = rowY(row) + 2
    const height = rowH(row) - 4
    const x = 2 + (pressed ? 3 : 0)
    const width = keyW - 4 - (pressed ? 3 : 0)
    g.globalAlpha = 1
    g.fillStyle = row === 0 ? (pressed ? theme.vocalPending : theme.bg) : pressed ? theme.note : theme.text
    g.beginPath()
    g.roundRect(x, y, width, height, [8, 0, 0, 8])
    g.fill()
    if (row === 0 && !pressed) {
      g.strokeStyle = theme.vocalPending
      g.lineWidth = 2
      g.stroke()
      g.lineWidth = 1
    }
    const flash = frame.flashes.get(row)
    const age = flash ? clock - flash.at : Infinity
    if (flash && age < FLASH_MS) {
      g.globalAlpha = 0.85 * (1 - age / FLASH_MS)
      g.fillStyle = theme[flash.judgment]
      g.beginPath()
      g.roundRect(x, y, width, height, [8, 0, 0, 8])
      g.fill()
    }
    g.globalAlpha = 1
    const cx = x + width / 2
    const cy = y + height / 2
    if (row === 0) {
      g.fillStyle = pressed ? theme.bg : theme.vocalPending
      g.font = frame.pressedLetter ? `700 ${Math.round(fontSize * 1.1)}px ${TEXT_FONT}` : `700 ${Math.round(fontSize * 0.6)}px ${TEXT_FONT}`
      g.fillText(frame.pressedLetter ? frame.pressedLetter.toUpperCase() : 'A–Z', cx, cy + fontSize * 0.25)
    } else {
      const big = Math.round(Math.min(22, height * 0.62))
      g.fillStyle = theme.bg
      g.font = `${big}px Shrikhand, Georgia, serif`
      g.fillText(String(row), cx - width * 0.14, cy + big * 0.36)
      g.globalAlpha = 0.5
      g.font = `700 ${Math.round(Math.min(12, height * 0.4))}px ${TEXT_FONT}`
      g.fillText(NOTE_NAMES[row]!, cx + width * 0.24, cy + 4)
    }
  }
  g.globalAlpha = 1
}

defineExpose({ draw })
</script>

<template>
  <canvas
    ref="canvas"
    class="lane"
    aria-label="Pista: as palavras e as notas correm da direita para a esquerda até a linha de acerto"
  />
</template>

<style scoped>
.lane {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
