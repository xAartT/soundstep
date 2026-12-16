<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { GameClock, LEAD_IN_SEC } from '../../core/clock'
import { applyLyrics, canRecordVocal, hasVocalTimings, toggleWordInput } from '../../core/editor/draft'
import { addNote, clearWordTime, markWord, moveNote, moveWord, removeNote, setNoteLane } from '../../core/editor/edit'
import { exportDraft, playtestDraft } from '../../core/editor/exporter'
import { nudgeStep, quantizeLayer, snapperFor } from '../../core/editor/grid'
import { computePeaks } from '../../core/editor/peaks'
import { NotesPass, recordedTime, VocalPass } from '../../core/editor/recording'
import { saveDraft } from '../../core/editor/storage'
import { formatPosition, Transport } from '../../core/editor/transport'
import type { Draft, GridSettings, Layer, SnapTarget, WordRef } from '../../core/editor/types'
import { resumePoint, skippedNotice } from '../../core/editor/untimed'
import { classifyKey } from '../../core/keys'
import { metronomeClicks } from '../../core/tempo'
import type { Chart, LayerType, Tempo } from '../../core/types'
import {
  addClip,
  clipAt,
  insertLayer,
  moveClip,
  removeClip,
  resizeClip,
  type ClipRef,
  type ClipResult,
} from '../../core/visual/clips'
import { layersOf } from '../../core/visual/edit'
import { vocalKeyOf } from '../../core/vocalKey'
import { createAnalyser, downloadText, reportingStorage, scheduleClick } from '../../platform'
import { PEAK_MS, type ClipHandle, type Selection } from '../editor/selection'
import type { EditorSession } from '../editor/session'
import TempoPanel from '../editor/TempoPanel.vue'
import Timeline from '../editor/Timeline.vue'
import VisualPanel from '../editor/VisualPanel.vue'
import WordList from '../editor/WordList.vue'
import TransportButton from '../ui/TransportButton.vue'

const props = defineProps<{
  ctx: AudioContext
  buffer: AudioBuffer
  session: EditorSession
  offset: number
}>()

const emit = defineEmits<{
  exit: []
  playtest: [chart: Chart, fromMs: number]
}>()

const ZOOMS = [50, 100, 200]
const durationMs = props.buffer.duration * 1000
const history = props.session.history
const peaks = computePeaks(props.buffer.getChannelData(0), Math.ceil(durationMs / PEAK_MS))
const transport = new Transport(() => props.ctx.currentTime, durationMs)
transport.seek(props.session.cursorMs)

const version = ref(0)
const cursor = ref(transport.positionMs())
const playing = ref(false)
const pxPerSec = ref(props.session.pxPerSec)
const viewStartMs = ref(Math.max(0, props.session.cursorMs - 2000))
const selection = ref<Selection | null>(null)
const dragPreview = shallowRef<Draft | null>(null)
const notice = ref<string | null>(null)
const errors = ref<string[]>([])
const untimed = shallowRef<WordRef[]>([])
const errorList = ref<HTMLElement>()
const layer = ref<'vocal' | 'notes'>('vocal')
const metronome = ref(false)
const area = ref<'chart' | 'visual'>('chart')
const timeline = ref<InstanceType<typeof Timeline>>()

interface Recording {
  layer: 'vocal' | 'notes'
  pass: VocalPass | NotesPass
  clock: GameClock
  startMs: number
}
const recording = shallowRef<Recording | null>(null)
const recordTick = ref(0)

const current = computed(() => {
  void version.value
  return history.current
})
const draft = computed<Draft>(() => {
  void recordTick.value
  return recording.value?.pass.preview() ?? dragPreview.value ?? current.value
})
const pointer = computed(() => {
  void recordTick.value
  const pass = recording.value?.pass
  return pass instanceof VocalPass ? pass.pointer() : null
})
const lyricsText = ref(textOf(current.value))
const meta = ref({ ...current.value.meta })
const canUndo = computed(() => (void version.value, history.canUndo))
const canRedo = computed(() => (void version.value, history.canRedo))

const selectedWord = computed(() => {
  const sel = selection.value
  if (sel?.kind !== 'word') return null
  const word = draft.value.lines[sel.ref.line]?.words[sel.ref.word]
  return word ? { ref: sel.ref, word, hasLetter: vocalKeyOf(word.text) !== null } : null
})
const selectedNote = computed(() => {
  const sel = selection.value
  if (sel?.kind !== 'note') return null
  const note = draft.value.notes[sel.index]
  return note ? { index: sel.index, note } : null
})

function textOf(d: Draft): string {
  return d.lines.map((l) => l.words.map((w) => w.text).join(' ')).join('\n')
}

let noticeTimer: ReturnType<typeof setTimeout> | undefined
function say(message: string) {
  notice.value = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.value = null), 3500)
}

function persist() {
  if (!saveDraft(reportingStorage, history.current)) say('Não foi possível salvar o rascunho')
}

function commit(next: Draft) {
  dragPreview.value = null
  if (next === history.current) return
  history.push(next)
  version.value++
  persist()
}

function undo() {
  history.undo()
  afterHistoryJump()
}
function redo() {
  history.redo()
  afterHistoryJump()
}
function afterHistoryJump() {
  dragPreview.value = null
  version.value++
  selection.value = null
  lyricsText.value = textOf(history.current)
  meta.value = { ...history.current.meta }
  persist()
}

// --- Áudio -----------------------------------------------------------------

const analyser = createAnalyser(props.ctx)
let source: AudioBufferSourceNode | null = null
function startSource(fromMs: number, whenSec = props.ctx.currentTime) {
  stopSource()
  source = props.ctx.createBufferSource()
  source.buffer = props.buffer
  source.connect(props.ctx.destination)
  if (analyser) source.connect(analyser)
  source.start(whenSec, fromMs / 1000)
}
function stopSource() {
  try {
    source?.stop()
  } catch {
    // já parado
  }
  source?.disconnect()
  source = null
}

async function play() {
  await props.ctx.resume()
  if (transport.positionMs() >= durationMs) transport.seek(0)
  transport.play()
  startSource(transport.positionMs())
  playing.value = true
  resetMetronome()
}
function pause() {
  transport.pause()
  stopSource()
  playing.value = false
}
function togglePlay() {
  if (recording.value) return
  if (playing.value) pause()
  else void play()
}
function seek(ms: number) {
  resetMetronome()
  transport.seek(ms)
  cursor.value = transport.positionMs()
  if (playing.value) startSource(transport.positionMs())
  follow(true)
}

// --- Gravação --------------------------------------------------------------

async function startRecording() {
  if (recording.value) return
  if (layer.value === 'vocal' && !canRecordVocal(current.value)) {
    say('Cole a letra antes de gravar o vocal')
    return
  }
  pause()
  selection.value = null
  errors.value = []
  await props.ctx.resume()
  const startMs = transport.positionMs()
  const clock = new GameClock(() => props.ctx.currentTime)
  const t0 = props.ctx.currentTime
  clock.start(startMs)
  startSource(startMs, t0 + LEAD_IN_SEC)
  const pass =
    layer.value === 'vocal'
      ? new VocalPass(current.value, startMs, snapperFor(current.value, 'vocal'))
      : new NotesPass(current.value, startMs, snapperFor(current.value, 'notes'))
  recording.value = { layer: layer.value, pass, clock, startMs }
  resetMetronome()
}

function stopRecording() {
  const rec = recording.value
  if (!rec) return
  const stopMs = Math.min(durationMs, recordedTime(rec.clock.timeMs(), props.offset))
  const next = rec.pass.finish(stopMs)
  recording.value = null
  stopSource()
  commit(next)
  seek(rec.startMs)
}

function recordKey(key: string) {
  const rec = recording.value
  if (!rec) return
  const t = recordedTime(rec.clock.timeMs(), props.offset)
  if (rec.pass instanceof VocalPass && /^[a-z]$/.test(key)) {
    if (rec.pass.tap(t) === 'exhausted') say('Todas as palavras já têm tempo')
  } else if (rec.pass instanceof NotesPass && /^[1-7]$/.test(key)) {
    rec.pass.press(Number(key), t)
  }
  recordTick.value++
}

// --- Edição ----------------------------------------------------------------

function onSelect(sel: Selection | null) {
  selection.value = sel
}

const SNAP_TARGET = { note: 'notes', word: 'vocal', clip: 'visual' } as const
const layerOf = (sel: Selection): SnapTarget => SNAP_TARGET[sel.kind]
/** Aplica o encaixe da camada, se houver BPM e ele estiver ligado. */
function snapIn(l: SnapTarget, ms: number): number {
  const snap = snapperFor(current.value, l)
  return snap ? snap(ms) : ms
}
function changeClip(ref: ClipRef, ms: number, handle: ClipHandle): ClipResult {
  return handle === 'move'
    ? moveClip(current.value, ref, ms, durationMs)
    : resizeClip(current.value, ref, handle, ms, durationMs)
}
function moveSelected(sel: Exclude<Selection, { kind: 'clip' }>, ms: number, base: Draft): Draft {
  const t = snapIn(layerOf(sel), ms)
  return sel.kind === 'word' ? moveWord(base, sel.ref, t, durationMs) : moveNote(base, sel.index, t, durationMs)
}
function onDrag(sel: Selection, ms: number, handle: ClipHandle) {
  if (sel.kind === 'clip') {
    // Posição recusada: o trecho volta para onde estava até o arraste sair dela.
    const result = changeClip(sel.ref, ms, handle)
    dragPreview.value = result.ok ? result.draft : null
    return
  }
  dragPreview.value = moveSelected(sel, ms, current.value)
}
function onDragEnd(sel: Selection, ms: number, handle: ClipHandle) {
  dragPreview.value = null
  if (sel.kind === 'clip') return commitResult(changeClip(sel.ref, ms, handle))
  commit(moveSelected(sel, ms, current.value))
}
function onAddNote(lane: number, ms: number) {
  const result = addNote(current.value, lane, snapIn('notes', ms))
  if (!result.ok) return say(result.message)
  commit(result.draft)
  selection.value = { kind: 'note', index: result.draft.notes.length - 1 }
}
/** Aplica uma edição de efeitos, ou mostra por que foi recusada. */
function commitResult(result: { ok: true; draft: Draft } | { ok: false; message: string }) {
  if (!result.ok) return say(result.message)
  commit(result.draft)
}
function onAddClip(layerIndex: number, ms: number) {
  const result = addClip(current.value, layerIndex, ms, durationMs)
  commitResult(result)
  if (result.ok) selection.value = { kind: 'clip', ref: result.ref }
}
function onRemoveClip(ref: ClipRef) {
  const result = removeClip(current.value, ref)
  commitResult(result)
  if (result.ok) selection.value = null
}
function onAddLayer(type: LayerType) {
  commitResult(insertLayer(current.value, type, transport.positionMs(), durationMs))
}
function onVisualChange(next: Draft) {
  // Ao mudar a ordem ou a lista de camadas, a referência do trecho selecionado deixa de valer.
  const shape = (d: Draft) => layersOf(d).map((l) => `${l.type}:${l.clips?.map((c) => c.startMs).join()}`).join('|')
  if (selection.value?.kind === 'clip' && shape(next) !== shape(current.value)) selection.value = null
  commit(next)
}
function showArea(next: 'chart' | 'visual') {
  area.value = next
  selection.value = null
}
function nudge(dir: number, shift: boolean) {
  const sel = selection.value
  if (!sel) return
  if (sel.kind === 'clip') {
    const clip = clipAt(current.value, sel.ref)
    const step = nudgeStep(current.value, 'visual', shift) ?? (shift ? 100 : 10)
    if (clip) commitResult(moveClip(current.value, sel.ref, clip.startMs + dir * step, durationMs))
    return
  }
  const word = sel.kind === 'word' ? current.value.lines[sel.ref.line]?.words[sel.ref.word] : null
  const time = sel.kind === 'word' ? word?.timeMs : current.value.notes[sel.index]?.timeMs
  if (time === null || time === undefined) return
  const step = nudgeStep(current.value, layerOf(sel), shift) ?? (shift ? 100 : 10)
  commit(moveSelected(sel, time + dir * step, current.value))
}
function removeSelected() {
  const sel = selection.value
  if (!sel) return
  if (sel.kind === 'clip') {
    onRemoveClip(sel.ref)
  } else if (sel.kind === 'note') {
    commit(removeNote(current.value, sel.index))
    selection.value = null
  } else {
    commit(clearWordTime(current.value, sel.ref))
  }
}
function changeLane(lane: number) {
  const sel = selection.value
  if (sel?.kind !== 'note') return
  commit(setNoteLane(current.value, sel.index, Math.min(7, Math.max(1, lane))))
}
function markAtCursor() {
  const sel = selection.value
  if (sel?.kind !== 'word') return
  const result = markWord(current.value, sel.ref, snapIn('vocal', transport.positionMs()), durationMs)
  if (!result.ok) return say(result.message)
  commit(result.draft)
}
function toggleInput() {
  const sel = selection.value
  if (sel?.kind !== 'word') return
  commit(toggleWordInput(current.value, sel.ref.line, sel.ref.word))
}
function applyLyricsText() {
  if (hasVocalTimings(current.value)) {
    const ok = window.confirm('Aplicar a letra nova apaga os tempos de todas as palavras. As notas continuam. Aplicar?')
    if (!ok) return
  }
  commit(applyLyrics(current.value, lyricsText.value))
  selection.value = null
}
function saveMeta() {
  const m = meta.value
  const before = current.value.meta
  if (m.title === before.title && m.artist === before.artist && m.creator === before.creator) return
  commit({ ...current.value, meta: { ...m } })
}

// --- Exportar e testar -----------------------------------------------------

function showBlocked(list: string[], refs: WordRef[], action: 'exportar' | 'testar') {
  errors.value = list
  untimed.value = refs
  say(`Não dá para ${action} ainda: veja o que falta abaixo.`)
  void nextTick(() => errorList.value?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
}
function clearErrors() {
  errors.value = []
  untimed.value = []
}
function exportJson() {
  const result = exportDraft(current.value, durationMs)
  if (!result.ok) return showBlocked(result.errors, result.untimed, 'exportar')
  clearErrors()
  downloadText(result.fileName, result.json)
  say(`Chart exportado: ${result.fileName}`)
}
function playtest() {
  const result = playtestDraft(current.value, durationMs)
  if (!result.ok) return showBlocked(result.errors, [], 'testar')
  clearErrors()
  pause()
  props.session.cursorMs = transport.positionMs()
  props.session.notice = result.skipped > 0 ? skippedNotice(result.skipped) : undefined
  emit('playtest', result.chart, transport.positionMs())
}
function goToFirstUntimed() {
  const ref = untimed.value[0]
  if (!ref) return
  selection.value = { kind: 'word', ref }
  seek(resumePoint(current.value, ref))
  layer.value = 'vocal'
}

// --- Tempo e grade ---------------------------------------------------------

function setTempo(tempo: Tempo | null) {
  commit({ ...current.value, tempo })
  if (!tempo) metronome.value = false
  resetMetronome()
}
function setGrid(grid: GridSettings) {
  commit({ ...current.value, grid })
}
function quantize(l: Layer) {
  const next = quantizeLayer(current.value, l, durationMs)
  if (next === current.value) return
  commit(next)
  selection.value = null
  say(l === 'notes' ? 'Notas encaixadas na grade.' : 'Palavras encaixadas na grade.')
}

const METRONOME_LOOKAHEAD_MS = 250
let metronomeUntil = -Infinity
function resetMetronome() {
  metronomeUntil = -Infinity
}
/** Agenda os cliques do próximo trecho; `positionMs` é a posição do áudio agora. */
function scheduleMetronome(positionMs: number) {
  const tempo = current.value.tempo
  if (!metronome.value || !tempo) return
  const from = Math.max(metronomeUntil, positionMs)
  const to = positionMs + METRONOME_LOOKAHEAD_MS
  if (to <= from) return
  const now = props.ctx.currentTime
  for (const click of metronomeClicks(tempo, from, Math.min(to, durationMs))) {
    scheduleClick(props.ctx, now + (click.timeMs - positionMs) / 1000, click.accent)
  }
  metronomeUntil = to
}

// --- Visualização ----------------------------------------------------------

function visibleMs() {
  return ((timeline.value?.width() ?? 800) / pxPerSec.value) * 1000
}
function clampView(ms: number) {
  return Math.max(0, Math.min(Math.max(0, durationMs - visibleMs() * 0.5), ms))
}
function follow(force = false) {
  const visible = visibleMs()
  const c = cursor.value
  if (force ? c < viewStartMs.value || c > viewStartMs.value + visible : c > viewStartMs.value + visible * 0.85) {
    viewStartMs.value = clampView(c - visible * 0.15)
  }
}
function setZoom(index: number) {
  const z = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, index))]!
  pxPerSec.value = z
  props.session.pxPerSec = z
  viewStartMs.value = clampView(cursor.value - visibleMs() * 0.3)
}
const zoomIndex = computed(() => ZOOMS.indexOf(pxPerSec.value))

let raf = 0
function frame() {
  raf = requestAnimationFrame(frame)
  const rec = recording.value
  if (rec) {
    cursor.value = Math.max(0, rec.clock.timeMs())
    if (rec.clock.timeMs() >= durationMs) stopRecording()
    else {
      scheduleMetronome(rec.clock.timeMs())
      follow()
    }
    return
  }
  cursor.value = transport.positionMs()
  if (playing.value) {
    if (cursor.value >= durationMs) pause()
    else scheduleMetronome(cursor.value)
    follow()
  }
}

// --- Teclado ---------------------------------------------------------------

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

function onKeyDown(event: KeyboardEvent) {
  if (recording.value) {
    if (event.key === 'Escape') {
      event.preventDefault()
      stopRecording()
      return
    }
    const key = classifyKey(event)
    if (key === null) return
    event.preventDefault()
    recordKey(key)
    return
  }
  const mod = event.ctrlKey || event.metaKey
  // Na área Visual o foco fica nos controles: ali os atalhos de desfazer continuam valendo.
  const onVisualControl = event.target instanceof HTMLElement && event.target.closest('.visual') !== null
  if (isTyping(event.target) && !(mod && onVisualControl)) return
  const k = event.key
  if (mod && (k === 'z' || k === 'Z')) {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if (mod && (k === 'y' || k === 'Y')) {
    event.preventDefault()
    redo()
    return
  }
  if (mod || event.altKey) return
  const sel = selection.value
  switch (k) {
    case ' ':
      event.preventDefault()
      togglePlay()
      return
    case 'Home':
      event.preventDefault()
      seek(0)
      return
    case 'Escape':
      selection.value = null
      return
    case 'Delete':
    case 'Backspace':
      if (!sel) return
      event.preventDefault()
      removeSelected()
      return
    case 'ArrowLeft':
    case 'ArrowRight': {
      event.preventDefault()
      const dir = k === 'ArrowLeft' ? -1 : 1
      if (sel) nudge(dir, event.shiftKey)
      else seek(transport.positionMs() + dir * (event.shiftKey ? 5000 : 1000))
      return
    }
    case 'ArrowUp':
    case 'ArrowDown':
      if (sel?.kind !== 'note') return
      event.preventDefault()
      changeLane((selectedNote.value?.note.lane ?? 1) + (k === 'ArrowUp' ? -1 : 1))
      return
  }
  if (sel?.kind === 'note' && /^[1-7]$/.test(k)) {
    event.preventDefault()
    changeLane(Number(k))
  }
}

watch(cursor, (c) => (props.session.cursorMs = c))

onMounted(() => {
  if (props.session.notice) {
    say(props.session.notice)
    props.session.notice = undefined
  }
  window.addEventListener('keydown', onKeyDown)
  raf = requestAnimationFrame(frame)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  cancelAnimationFrame(raf)
  clearTimeout(noticeTimer)
  if (recording.value) stopRecording()
  stopSource()
})
</script>

<template>
  <main class="editor">
    <header class="top">
      <button type="button" class="back" @click="emit('exit')">Voltar</button>
      <div class="meta">
        <label>
          <span class="dim">Título</span>
          <input v-model="meta.title" type="text" @change="saveMeta" />
        </label>
        <label>
          <span class="dim">Artista</span>
          <input v-model="meta.artist" type="text" @change="saveMeta" />
        </label>
        <label>
          <span class="dim">Criado por</span>
          <input v-model="meta.creator" type="text" @change="saveMeta" />
        </label>
      </div>
      <div class="top-actions">
        <TransportButton icon="play" :disabled="!!recording" @click="playtest">Testar do cursor</TransportButton>
        <TransportButton variant="quiet" :disabled="!!recording" @click="exportJson">Exportar JSON</TransportButton>
      </div>
    </header>

    <section class="bar">
      <div class="transport">
        <TransportButton
          :icon="playing ? 'stop' : 'play'"
          variant="quiet"
          :disabled="!!recording"
          :aria-label="playing ? 'Pausar' : 'Tocar'"
          @click="togglePlay"
        >
          {{ playing ? 'Pausar' : 'Tocar' }}
        </TransportButton>
        <span class="clock">
          {{ formatPosition(cursor) }} <span class="dim">/ {{ formatPosition(durationMs) }}</span>
        </span>
      </div>

      <div class="record" :class="{ live: recording }">
        <div class="layer" role="radiogroup" aria-label="Camada para gravar">
          <button
            type="button"
            role="radio"
            :aria-checked="layer === 'vocal'"
            :disabled="!!recording"
            @click="layer = 'vocal'"
          >
            Vocal
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="layer === 'notes'"
            :disabled="!!recording"
            @click="layer = 'notes'"
          >
            Notas
          </button>
        </div>
        <button v-if="!recording" type="button" class="rec" @click="startRecording">
          <span class="dot" aria-hidden="true" /> Gravar
        </button>
        <button v-else type="button" class="rec on" @click="stopRecording">
          <span class="dot" aria-hidden="true" /> Parar
        </button>
      </div>

      <div class="history">
        <button type="button" :disabled="!canUndo || !!recording" title="Desfazer (Ctrl+Z)" @click="undo">Desfazer</button>
        <button type="button" :disabled="!canRedo || !!recording" title="Refazer (Ctrl+Shift+Z)" @click="redo">
          Refazer
        </button>
      </div>

      <div class="zoom" aria-label="Zoom da timeline">
        <button type="button" :disabled="zoomIndex <= 0" aria-label="Diminuir zoom" @click="setZoom(zoomIndex - 1)">
          −
        </button>
        <span class="dim">{{ pxPerSec }} px/s</span>
        <button
          type="button"
          :disabled="zoomIndex >= ZOOMS.length - 1"
          aria-label="Aumentar zoom"
          @click="setZoom(zoomIndex + 1)"
        >
          +
        </button>
      </div>
    </section>

    <TempoPanel
      :tempo="draft.tempo"
      :grid="draft.grid"
      :metronome="metronome"
      :cursor-ms="cursor"
      :disabled="!!recording"
      @tempo="setTempo"
      @grid="setGrid"
      @metronome="(on) => { metronome = on; resetMetronome() }"
      @quantize="quantize"
    />

    <p v-if="recording" class="rec-hint">
      <template v-if="recording.layer === 'vocal'">
        Aperte <strong>qualquer letra</strong> no começo de cada palavra cantada. A palavra marcada em vermelho é a
        próxima.
      </template>
      <template v-else>Toque as notas com <kbd>1</kbd> a <kbd>7</kbd>.</template>
      <kbd>Esc</kbd> para parar.
    </p>

    <Timeline
      ref="timeline"
      :draft="draft"
      :duration-ms="durationMs"
      :cursor-ms="cursor"
      :view-start-ms="viewStartMs"
      :px-per-sec="pxPerSec"
      :peaks="peaks"
      :selection="selection"
      :recording="!!recording"
      :show-visual="area === 'visual'"
      @seek="seek"
      @select="onSelect"
      @drag="onDrag"
      @drag-end="onDragEnd"
      @add-note="onAddNote"
      @add-clip="onAddClip"
      @scroll="viewStartMs = clampView($event)"
    />
    <input
      class="scroller"
      type="range"
      min="0"
      :max="Math.max(0, durationMs)"
      step="100"
      :value="viewStartMs"
      aria-label="Rolar a timeline"
      @input="viewStartMs = clampView(Number(($event.target as HTMLInputElement).value))"
    />

    <p class="status" aria-live="polite">
      <span v-if="notice">{{ notice }}</span>
    </p>
    <div v-if="errors.length" ref="errorList" class="errors" aria-live="polite">
      <ul>
        <li v-for="error in errors" :key="error">{{ error }}</li>
      </ul>
      <TransportButton v-if="untimed.length" variant="quiet" @click="goToFirstUntimed">
        Ir para a primeira palavra sem tempo
      </TransportButton>
    </div>

    <div class="areas" role="radiogroup" aria-label="Área do editor">
      <button type="button" role="radio" :aria-checked="area === 'chart'" @click="showArea('chart')">Letra e seleção</button>
      <button type="button" role="radio" :aria-checked="area === 'visual'" @click="showArea('visual')">Visual</button>
    </div>

    <VisualPanel
      v-if="area === 'visual'"
      :draft="dragPreview ?? current"
      :cursor-ms="cursor"
      :analyser="analyser"
      :disabled="!!recording"
      :selected-clip="selection?.kind === 'clip' ? selection.ref : null"
      @change="onVisualChange"
      @preview="dragPreview = $event"
      @add-layer="onAddLayer"
      @add-clip="onAddClip($event, cursor)"
      @remove-clip="onRemoveClip"
    />
    <section v-else class="panels">
      <div class="panel lyrics">
        <h2>Letra</h2>
        <textarea
          v-model="lyricsText"
          rows="9"
          spellcheck="false"
          placeholder="Cole a letra aqui, um verso por linha."
          :disabled="!!recording"
        />
        <TransportButton variant="quiet" :disabled="!!recording" @click="applyLyricsText">Aplicar letra</TransportButton>
      </div>

      <div class="panel words-panel">
        <h2>Palavras</h2>
        <WordList :draft="draft" :selection="selection" :pointer="pointer" @select="onSelect" />
      </div>

      <div class="panel inspector">
        <h2>Seleção</h2>
        <template v-if="selectedWord">
          <p class="big">{{ selectedWord.word.text }}</p>
          <p class="dim">
            {{
              !selectedWord.word.input
                ? 'Não conta como input'
                : selectedWord.word.timeMs === null
                  ? 'Sem tempo'
                  : formatPosition(selectedWord.word.timeMs)
            }}
          </p>
          <label class="check">
            <input
              type="checkbox"
              :checked="selectedWord.word.input"
              :disabled="!selectedWord.hasLetter && !selectedWord.word.input"
              @change="toggleInput"
            />
            Conta como input
          </label>
          <div class="row">
            <TransportButton variant="quiet" :disabled="!selectedWord.word.input" @click="markAtCursor">
              Marcar no cursor
            </TransportButton>
            <TransportButton
              variant="quiet"
              :disabled="!selectedWord.word.input || selectedWord.word.timeMs === null"
              @click="removeSelected"
            >
              Tirar o tempo
            </TransportButton>
          </div>
        </template>
        <template v-else-if="selectedNote">
          <p class="big">Tecla {{ selectedNote.note.lane }}</p>
          <p class="dim">{{ formatPosition(selectedNote.note.timeMs) }}</p>
          <p class="dim small">↑ ↓ ou <kbd>1</kbd>–<kbd>7</kbd> mudam a tecla. ← → ajustam o tempo.</p>
          <TransportButton variant="quiet" @click="removeSelected">Apagar nota</TransportButton>
        </template>
        <template v-else>
          <p class="dim small">
            Clique numa palavra ou nota. <kbd>Espaço</kbd> toca e pausa, <kbd>←</kbd> <kbd>→</kbd> movem o cursor,
            duplo clique nas faixas de notas cria uma nota.
          </p>
        </template>
      </div>
    </section>
  </main>
</template>

<style scoped>
.editor {
  max-width: 1240px;
  margin: 0 auto;
  padding: 1rem;
  display: grid;
  gap: 0.8rem;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 1rem;
}
.back {
  border: 0;
  background: none;
  font-weight: 700;
  color: var(--dim);
  cursor: pointer;
  padding: 0.4rem 0;
}
.back:hover {
  color: var(--text);
}
.meta {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.meta label {
  display: grid;
  gap: 0.15rem;
  font-size: 0.8rem;
  flex: 1;
  min-width: 140px;
}
input[type='text'],
textarea {
  font: inherit;
  font-size: 0.95rem;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0.4rem 0.6rem;
}
.top-actions {
  display: flex;
  gap: 0.6rem;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;
}
.transport {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.clock {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.record {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem;
  border-radius: 12px;
  box-shadow: inset 0 0 0 1px var(--line);
}
.record.live {
  box-shadow: inset 0 0 0 2px var(--miss);
}
.layer,
.areas {
  display: flex;
}
.layer button,
.areas button,
.history button,
.zoom button {
  border: 0;
  background: transparent;
  color: var(--dim);
  font-weight: 700;
  padding: 0.4rem 0.7rem;
  border-radius: 8px;
  cursor: pointer;
}
.layer button[aria-checked='true'],
.areas button[aria-checked='true'] {
  background: var(--surface);
  color: var(--text);
  box-shadow: inset 0 0 0 1px var(--line);
}
.layer button:disabled,
.history button:disabled,
.zoom button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.rec {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  border: 0;
  border-radius: 8px;
  padding: 0.45rem 0.9rem;
  font-weight: 700;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
}
.rec .dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--miss);
}
.rec.on {
  background: var(--miss);
}
.rec.on .dot {
  background: var(--text);
  animation: pulse 0.9s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.3;
  }
}
.history,
.zoom {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
.zoom {
  margin-left: auto;
}
.zoom span {
  font-size: 0.85rem;
  min-width: 6ch;
  text-align: center;
}
.rec-hint {
  margin: 0;
  padding: 0.5rem 0.8rem;
  border-left: 3px solid var(--miss);
  background: color-mix(in srgb, var(--miss) 12%, transparent);
}
.scroller {
  width: 100%;
  accent-color: var(--amber);
  margin: -0.4rem 0 0;
}
.status {
  margin: 0;
  min-height: 1.4em;
  font-weight: 700;
  color: var(--amber);
}
.errors {
  margin: 0;
  padding: 0.75rem 1rem;
  border-left: 3px solid var(--crimson);
  background: color-mix(in srgb, var(--crimson) 12%, transparent);
  font-size: 0.92rem;
  display: grid;
  gap: 0.6rem;
  justify-items: start;
}
.errors ul {
  margin: 0;
  padding-left: 1rem;
  display: grid;
  gap: 0.25rem;
}
.panels {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(280px, 1.4fr) minmax(220px, 0.8fr);
  gap: 0.8rem;
  align-items: start;
}
.panel {
  display: grid;
  gap: 0.6rem;
  padding: 1rem;
  border-radius: 12px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
}
.panel h2 {
  margin: 0;
  font-size: 1rem;
}
textarea {
  resize: vertical;
  line-height: 1.5;
}
.big {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.6rem;
  line-height: 1.1;
  color: var(--amber);
  overflow-wrap: anywhere;
}
.inspector p {
  margin: 0;
}
.small {
  font-size: 0.9rem;
}
.check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
}
.check input {
  accent-color: var(--amber);
  width: 1.1rem;
  height: 1.1rem;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
@media (max-width: 900px) {
  .panels {
    grid-template-columns: 1fr;
  }
}
</style>
