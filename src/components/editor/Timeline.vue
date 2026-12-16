<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Draft } from '../../core/editor/types'
import { gridLines } from '../../core/tempo'
import { getTheme, layerColor } from '../../core/theme'
import type { VisualClip } from '../../core/types'
import { layersOf } from '../../core/visual/edit'
import { PEAK_MS, sameSelection, type ClipHandle, type Selection } from './selection'
import { LAYER_NAMES } from './visualNames'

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
  /** Mostra uma faixa por camada de efeito, abaixo das notas. */
  showVisual: boolean
}>()

const emit = defineEmits<{
  seek: [ms: number]
  select: [selection: Selection | null]
  drag: [selection: Selection, ms: number, handle: ClipHandle]
  dragEnd: [selection: Selection, ms: number, handle: ClipHandle]
  addClip: [layer: number, ms: number]
  addNote: [lane: number, ms: number]
  scroll: [viewStartMs: number]
}>()


const RULER = 22
const WAVE = 56
const VOCAL = 44
const LANE = 16
const VOCAL_TOP = RULER + WAVE
const NOTES_TOP = VOCAL_TOP + VOCAL
const VISUAL_TOP = NOTES_TOP + LANE * 7 + 4
const VISUAL_ROW = 24
/** Largura da borda que estica o trecho. */
const EDGE = 6
const layers = computed(() => (props.showVisual ? layersOf(props.draft) : []))
const height = computed(() => VISUAL_TOP + layers.value.length * VISUAL_ROW + (layers.value.length ? 4 : 0))
/** Topo da faixa da tecla: o agudo fica em cima, como na pista do jogo (7 em cima, 1 embaixo). */
const laneTop = (lane: number) => NOTES_TOP + (7 - lane) * LANE

const theme = getTheme()
const canvas = ref<HTMLCanvasElement>()
let raf = 0
let drag: {
  selection: Selection
  handle: ClipHandle
  x0: number
  origin: number
  moved: boolean
  pointerId: number
} | null = null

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

interface ClipHit {
  selection: Selection & { kind: 'clip' }
  clip: VisualClip
  x: number
  w: number
}

const rowTop = (layer: number) => VISUAL_TOP + layer * VISUAL_ROW
/** Camada da faixa em `y`, ou null fora das faixas de efeitos. */
function layerAt(y: number): number | null {
  const index = Math.floor((y - VISUAL_TOP) / VISUAL_ROW)
  return index >= 0 && index < layers.value.length ? index : null
}

function clipHits(layer: number): ClipHit[] {
  return (layers.value[layer]?.clips ?? []).map((clip, i) => ({
    selection: { kind: 'clip', ref: { layer, clip: i } },
    clip,
    x: msToX(clip.startMs),
    w: ((clip.endMs - clip.startMs) / 1000) * props.pxPerSec,
  }))
}

/** Trecho em (x, y) e a parte dele que o arraste muda. */
function clipHitAt(x: number, y: number): { hit: ClipHit; handle: ClipHandle } | null {
  const layer = layerAt(y)
  const hit = layer === null ? undefined : clipHits(layer).find((h) => x >= h.x && x < h.x + h.w)
  if (!hit) return null
  const edge = Math.min(EDGE, hit.w / 3)
  return { hit, handle: x < hit.x + edge ? 'start' : x >= hit.x + hit.w - edge ? 'end' : 'move' }
}

/** Contorno da presença do trecho: sobe na entrada e desce na saída. */
function tracePresence(g: CanvasRenderingContext2D, hit: ClipHit, top: number, h: number) {
  const { startMs, endMs, fadeInMs, fadeOutMs } = hit.clip
  const length = endMs - startMs
  // Entrada e saída que se cruzam não chegam à força total.
  const squeeze = Math.min(1, length / Math.max(1, fadeInMs + fadeOutMs))
  const px = hit.w / length
  const peak = top + h * (1 - squeeze)
  g.beginPath()
  g.moveTo(hit.x, top + h)
  g.lineTo(hit.x + fadeInMs * squeeze * px, peak)
  g.lineTo(hit.x + hit.w - fadeOutMs * squeeze * px, peak)
  g.lineTo(hit.x + hit.w, top + h)
  g.closePath()
}

function drawLayers(g: CanvasRenderingContext2D, w: number) {
  g.font = '700 11px "Atkinson Hyperlegible", system-ui, sans-serif'
  g.textAlign = 'left'
  const h = VISUAL_ROW - 6
  layers.value.forEach((layer, i) => {
    const top = rowTop(i) + 3
    g.globalAlpha = i % 2 ? 0.02 : 0.04
    g.fillStyle = theme.text
    g.fillRect(0, rowTop(i), w, VISUAL_ROW)
    g.fillStyle = layerColor(layer.color)
    if (!layer.clips?.length) {
      const from = Math.max(0, msToX(0))
      const to = Math.min(w, msToX(props.durationMs))
      g.globalAlpha = 0.3
      g.fillRect(from, top, to - from, h)
      g.globalAlpha = 0.8
      g.fillStyle = theme.text
      g.fillText('música toda', from + 8, top + h / 2 + 1)
      return
    }
    for (const hit of clipHits(i)) {
      if (hit.x + hit.w < 0 || hit.x > w) continue
      g.fillStyle = layerColor(layer.color)
      g.globalAlpha = 0.25
      g.fillRect(hit.x, top, hit.w, h)
      g.globalAlpha = 0.9
      tracePresence(g, hit, top, h)
      g.fill()
      if (sameSelection(hit.selection, props.selection)) {
        g.globalAlpha = 1
        g.strokeStyle = theme.text
        g.lineWidth = 2
        g.strokeRect(hit.x + 1, top + 1, Math.max(2, hit.w - 2), h - 2)
        g.lineWidth = 1
      }
    }
  })
}

function draw() {
  raf = 0
  const el = canvas.value
  const g = el?.getContext('2d')
  if (!el || !g) return
  const dpr = window.devicePixelRatio || 1
  const w = el.clientWidth
  const HEIGHT = height.value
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

  drawLayers(g, w)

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

watch(() => [props.draft, props.cursorMs, props.viewStartMs, props.pxPerSec, props.selection, props.recording, props.peaks, props.showVisual], schedule, {
  flush: 'post',
})

function local(event: PointerEvent | MouseEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function hitAt(x: number, y: number): Hit | null {
  const g = canvas.value?.getContext('2d')
  if (!g) return null
  if (y >= VISUAL_TOP) return null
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
  const onClip = clipHitAt(x, y)
  if (onClip) {
    const { hit: target, handle } = onClip
    emit('select', target.selection)
    const origin = handle === 'end' ? target.clip.endMs : target.clip.startMs
    drag = { selection: target.selection, handle, x0: x, origin, moved: false, pointerId: event.pointerId }
    canvas.value?.setPointerCapture(event.pointerId)
  } else if (hit) {
    emit('select', hit.selection)
    drag = { selection: hit.selection, handle: 'move', x0: x, origin: hit.timeMs, moved: false, pointerId: event.pointerId }
    canvas.value?.setPointerCapture(event.pointerId)
  } else {
    emit('select', null)
    emit('seek', Math.max(0, Math.min(props.durationMs, xToMs(x))))
  }
}

function onPointerMove(event: PointerEvent) {
  if (!drag) {
    const { x, y } = local(event)
    const handle = props.recording ? undefined : clipHitAt(x, y)?.handle
    canvas.value!.style.cursor = handle === 'move' ? 'grab' : handle ? 'ew-resize' : ''
    return
  }
  const { x } = local(event)
  if (!drag.moved && Math.abs(x - drag.x0) < 3) return
  drag.moved = true
  emit('drag', drag.selection, drag.origin + ((x - drag.x0) / props.pxPerSec) * 1000, drag.handle)
}

function onPointerUp(event: PointerEvent) {
  if (!drag) return
  const { x } = local(event)
  if (drag.moved) emit('dragEnd', drag.selection, drag.origin + ((x - drag.x0) / props.pxPerSec) * 1000, drag.handle)
  canvas.value?.releasePointerCapture(drag.pointerId)
  drag = null
}

function onDoubleClick(event: MouseEvent) {
  if (props.recording) return
  const { x, y } = local(event)
  const layer = layerAt(y)
  if (layer !== null) {
    if (!clipHitAt(x, y)) emit('addClip', layer, xToMs(x))
    return
  }
  if (y < NOTES_TOP || y >= VISUAL_TOP || hitAt(x, y)) return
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
      <span :style="{ height: `${16 * 7 + 4}px` }">Notas</span>
      <span v-for="(layer, i) in layers" :key="i" :style="{ height: `${VISUAL_ROW}px` }">
        {{ i + 1 }}. {{ LAYER_NAMES[layer.type] }}
      </span>
    </div>
    <canvas
      ref="canvas"
      :style="{ height: `${height}px` }"
      aria-label="Timeline: clique para mover o cursor, arraste inputs para ajustar, duplo clique nas notas ou nos efeitos para criar"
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
