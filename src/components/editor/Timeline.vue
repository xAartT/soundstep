<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Draft } from '../../core/editor/types'
import { gridLines } from '../../core/tempo'
import { getTheme } from '../../core/theme'
import { PEAK_MS, sameSelection, type Selection } from './selection'

const props = defineProps<{
  draft: Draft
  durationMs: number
  cursorMs: number
  viewStartMs: number
  pxPerSec: number
  /** Picos a cada PEAK_MS ms. */
  peaks: number[]
  selection: Selection | null
  recording: boolean
}>()

const emit = defineEmits<{
  seek: [ms: number]
  select: [selection: Selection | null]
  drag: [selection: Selection, ms: number]
  dragEnd: [selection: Selection, ms: number]
  addNote: [lane: number, ms: number]
  scroll: [viewStartMs: number]
}>()


const RULER = 22
const WAVE = 56
const VOCAL = 44
const LANE = 16
const VOCAL_TOP = RULER + WAVE
const NOTES_TOP = VOCAL_TOP + VOCAL
const HEIGHT = NOTES_TOP + LANE * 7 + 4
/** Topo da faixa da tecla: o agudo fica em cima, como na pista do jogo (7 em cima, 1 embaixo). */
const laneTop = (lane: number) => NOTES_TOP + (7 - lane) * LANE

const theme = getTheme()
const canvas = ref<HTMLCanvasElement>()
let raf = 0
let drag: { selection: Selection; x0: number; origin: number; moved: boolean; pointerId: number } | null = null

const msToX = (ms: number) => ((ms - props.viewStartMs) / 1000) * props.pxPerSec
const xToMs = (x: number) => props.viewStartMs + (x / props.pxPerSec) * 1000

interface Hit {
  selection: Selection
  x: number
  y: number
  w: number
  h: number
  timeMs: number
}

function wordHits(g: CanvasRenderingContext2D): Hit[] {
  const hits: Hit[] = []
  g.font = '700 13px "Atkinson Hyperlegible", system-ui, sans-serif'
  props.draft.lines.forEach((line, li) =>
    line.words.forEach((w, wi) => {
      if (!w.input || w.timeMs === null) return
      const x = msToX(w.timeMs)
      hits.push({
        selection: { kind: 'word', ref: { line: li, word: wi } },
        x,
        y: VOCAL_TOP + 8,
        w: g.measureText(w.text).width + 14,
        h: VOCAL - 16,
        timeMs: w.timeMs,
      })
    }),
  )
  // Cada etiqueta termina onde a próxima começa, para não se sobreporem.
  hits.forEach((hit, i) => {
    const next = hits[i + 1]
    if (next) hit.w = Math.max(10, Math.min(hit.w, next.x - hit.x - 1))
  })
  return hits
}

function noteHits(): Hit[] {
  return props.draft.notes.map((n, index) => ({
    selection: { kind: 'note', index },
    x: msToX(n.timeMs) - 6,
    y: laneTop(n.lane) + 2,
    w: 12,
    h: LANE - 4,
    timeMs: n.timeMs,
  }))
}

function draw() {
  raf = 0
  const el = canvas.value
  const g = el?.getContext('2d')
  if (!el || !g) return
  const dpr = window.devicePixelRatio || 1
  const w = el.clientWidth
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(HEIGHT * dpr)) {
    el.width = Math.round(w * dpr)
    el.height = Math.round(HEIGHT * dpr)
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, HEIGHT)
  g.textBaseline = 'middle'

  // Fundo das faixas de nota, alternado como no piano roll do jogo.
  g.fillStyle = theme.text
  for (let lane = 0; lane < 7; lane++) {
    g.globalAlpha = lane % 2 ? 0.04 : 0.02
    g.fillRect(0, NOTES_TOP + lane * LANE, w, LANE)
  }
  g.globalAlpha = 0.03
  g.fillRect(0, VOCAL_TOP, w, VOCAL)

  // Fim do áudio.
  const endX = msToX(props.durationMs)
  if (endX < w) {
    g.globalAlpha = 0.5
    g.fillStyle = theme.bg
    g.fillRect(endX, 0, w - endX, HEIGHT)
  }

  g.font = '700 11px "Atkinson Hyperlegible", system-ui, sans-serif'
  g.textAlign = 'left'
  const tempo = props.draft.tempo
  if (tempo) {
    // Grade musical: compassos (fortes, numerados), tempos e subdivisões (só com 6 px ou mais).
    const lines = gridLines(tempo, props.draft.grid.division, props.viewStartMs, Math.min(xToMs(w), props.durationMs))
    const subPx = lines.length > 1 ? Math.min(...lines.slice(1).map((l, i) => l.timeMs - lines[i]!.timeMs)) / 1000 * props.pxPerSec : Infinity
    for (const l of lines) {
      if (l.kind === 'sub' && subPx < 6) continue
      const x = Math.round(msToX(l.timeMs)) + 0.5
      g.fillStyle = l.kind === 'bar' ? theme.vocalPending : theme.text
      g.globalAlpha = l.kind === 'bar' ? 0.55 : l.kind === 'beat' ? 0.2 : 0.08
      g.fillRect(x, l.kind === 'bar' ? 0 : RULER, 1, HEIGHT)
      if (l.kind === 'bar' && l.bar !== null) {
        g.globalAlpha = 0.9
        g.fillText(String(l.bar), x + 4, 11)
      }
    }
  } else {
    // Régua em segundos: marca a cada segundo, número a cada 5 s (ou 1 s com zoom alto).
    const labelEvery = props.pxPerSec >= 150 ? 1 : 5
    const firstSec = Math.max(0, Math.floor(props.viewStartMs / 1000))
    const lastSec = Math.ceil(xToMs(w) / 1000)
    for (let s = firstSec; s <= lastSec && s * 1000 <= props.durationMs; s++) {
      const x = Math.round(msToX(s * 1000)) + 0.5
      const major = s % labelEvery === 0
      g.globalAlpha = major ? 0.35 : 0.15
      g.fillStyle = theme.text
      g.fillRect(x, major ? 8 : 14, 1, major ? HEIGHT - 8 : 8)
      if (major) {
        g.globalAlpha = 0.6
        const m = Math.floor(s / 60)
        g.fillText(`${m}:${String(s % 60).padStart(2, '0')}`, x + 4, 11)
      }
    }
  }

  // Forma de onda.
  g.fillStyle = theme.text
  g.globalAlpha = 0.28
  const mid = RULER + WAVE / 2
  for (let x = 0; x < Math.min(w, endX); x++) {
    const from = Math.floor(xToMs(x) / PEAK_MS)
    const to = Math.max(from + 1, Math.floor(xToMs(x + 1) / PEAK_MS))
    let peak = 0
    for (let i = Math.max(0, from); i < to && i < props.peaks.length; i++) peak = Math.max(peak, props.peaks[i]!)
    const hgt = Math.max(1, peak * (WAVE - 8))
    g.fillRect(x, mid - hgt / 2, 1, hgt)
  }

  // Palavras.
  g.textAlign = 'left'
  for (const hit of wordHits(g)) {
    if (hit.x + hit.w < 0 || hit.x - 2 > w) continue
    const selected = sameSelection(hit.selection, props.selection)
    const word = hit.selection.kind === 'word' ? props.draft.lines[hit.selection.ref.line]!.words[hit.selection.ref.word]! : null
    g.globalAlpha = 1
    g.fillStyle = theme.vocalPending
    g.fillRect(Math.round(hit.x), VOCAL_TOP + 4, 2, VOCAL - 8)
    g.fillStyle = selected ? theme.vocalPending : theme.bg
    g.beginPath()
    g.roundRect(hit.x + 2, hit.y, hit.w - 2, hit.h, [0, 6, 6, 0])
    g.fill()
    if (!selected) {
      g.strokeStyle = theme.vocalPending
      g.globalAlpha = 0.5
      g.stroke()
    }
    g.globalAlpha = 1
    g.fillStyle = selected ? theme.bg : theme.vocalPending
    g.font = '700 13px "Atkinson Hyperlegible", system-ui, sans-serif'
    g.save()
    g.beginPath()
    g.rect(hit.x + 2, hit.y, hit.w - 4, hit.h)
    g.clip()
    g.fillText(word?.text ?? '', hit.x + 8, hit.y + hit.h / 2 + 1)
    g.restore()
  }

  // Notas.
  for (const hit of noteHits()) {
    if (hit.x + hit.w < 0 || hit.x > w) continue
    const selected = sameSelection(hit.selection, props.selection)
    g.globalAlpha = 1
    g.fillStyle = selected ? theme.vocalPending : theme.note
    g.beginPath()
    g.roundRect(hit.x, hit.y, hit.w, hit.h, 4)
    g.fill()
    if (selected) {
      g.strokeStyle = theme.text
      g.lineWidth = 2
      g.stroke()
      g.lineWidth = 1
    }
  }

  // Rótulos das faixas.
  g.globalAlpha = 0.45
  g.fillStyle = theme.text
  g.font = '700 10px "Atkinson Hyperlegible", system-ui, sans-serif'
  g.textAlign = 'right'
  for (let lane = 1; lane <= 7; lane++) g.fillText(String(lane), w - 6, laneTop(lane) + LANE / 2)

  // Cursor.
  const cx = Math.round(msToX(props.cursorMs))
  g.globalAlpha = 1
  g.fillStyle = props.recording ? theme.miss : theme.timingLine
  g.fillRect(cx - 1, 0, 2, HEIGHT)
  g.beginPath()
  g.moveTo(cx - 6, 0)
  g.lineTo(cx + 6, 0)
  g.lineTo(cx, 8)
  g.fill()
  g.globalAlpha = 1
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(draw)
}

watch(() => [props.draft, props.cursorMs, props.viewStartMs, props.pxPerSec, props.selection, props.recording, props.peaks], schedule)

function local(event: PointerEvent | MouseEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function hitAt(x: number, y: number): Hit | null {
  const g = canvas.value?.getContext('2d')
  if (!g) return null
  if (y >= NOTES_TOP) {
    const hits = noteHits().reverse()
    return hits.find((h) => x >= h.x - 2 && x <= h.x + h.w + 2 && y >= h.y && y <= h.y + h.h) ?? null
  }
  if (y >= VOCAL_TOP) {
    const hits = wordHits(g).reverse()
    return hits.find((h) => x >= h.x - 2 && x <= h.x + h.w && y >= h.y - 4 && y <= h.y + h.h + 4) ?? null
  }
  return null
}

function onPointerDown(event: PointerEvent) {
  if (props.recording || event.button !== 0) return
  const { x, y } = local(event)
  const hit = hitAt(x, y)
  if (hit) {
    emit('select', hit.selection)
    drag = { selection: hit.selection, x0: x, origin: hit.timeMs, moved: false, pointerId: event.pointerId }
    canvas.value?.setPointerCapture(event.pointerId)
  } else {
    emit('select', null)
    emit('seek', Math.max(0, Math.min(props.durationMs, xToMs(x))))
  }
}

function onPointerMove(event: PointerEvent) {
  if (!drag) return
  const { x } = local(event)
  if (!drag.moved && Math.abs(x - drag.x0) < 3) return
  drag.moved = true
  emit('drag', drag.selection, drag.origin + ((x - drag.x0) / props.pxPerSec) * 1000)
}

function onPointerUp(event: PointerEvent) {
  if (!drag) return
  const { x } = local(event)
  if (drag.moved) emit('dragEnd', drag.selection, drag.origin + ((x - drag.x0) / props.pxPerSec) * 1000)
  canvas.value?.releasePointerCapture(drag.pointerId)
  drag = null
}

function onDoubleClick(event: MouseEvent) {
  if (props.recording) return
  const { x, y } = local(event)
  if (y < NOTES_TOP || hitAt(x, y)) return
  const lane = Math.min(7, Math.max(1, 7 - Math.floor((y - NOTES_TOP) / LANE)))
  emit('addNote', lane, Math.max(0, Math.min(props.durationMs, xToMs(x))))
}

function onWheel(event: WheelEvent) {
  event.preventDefault()
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
  emit('scroll', props.viewStartMs + (delta / props.pxPerSec) * 1000)
}

let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(schedule)
  if (canvas.value) observer.observe(canvas.value)
  document.fonts?.ready.then(schedule)
  schedule()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(raf)
})

defineExpose({ width: () => canvas.value?.clientWidth ?? 0 })
</script>

<template>
  <div class="timeline">
    <div class="labels" aria-hidden="true">
      <span :style="{ height: `${22 + 56}px` }">Áudio</span>
      <span :style="{ height: '44px' }">Vocal</span>
      <span :style="{ height: `${16 * 7}px` }">Notas</span>
    </div>
    <canvas
      ref="canvas"
      :style="{ height: `${HEIGHT}px` }"
      aria-label="Timeline: clique para mover o cursor, arraste inputs para ajustar, duplo clique nas notas para criar"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @dblclick="onDoubleClick"
      @wheel="onWheel"
    />
  </div>
</template>

<style scoped>
.timeline {
  display: grid;
  grid-template-columns: auto 1fr;
  border-radius: 12px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
  overflow: hidden;
}
.labels {
  display: grid;
  align-content: start;
  padding: 0 0.6rem;
  border-right: 1px solid var(--line);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--dim);
}
.labels span {
  display: flex;
  align-items: center;
}
canvas {
  width: 100%;
  display: block;
  touch-action: none;
  cursor: crosshair;
}
</style>
