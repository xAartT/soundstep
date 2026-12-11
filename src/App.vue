<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { parseChart } from './core/chart'
import { draftFromChart, emptyDraft } from './core/editor/draft'
import { canOpenEditor } from './core/editor/entry'
import { History } from './core/editor/history'
import { loadDraft, saveDraft } from './core/editor/storage'
import type { Draft } from './core/editor/types'
import { loadMetronome, saveMetronome } from './core/metronome'
import { loadOffset, saveOffset } from './core/offset'
import { setupStatus, type AudioState } from './core/setup'
import type { Chart, ParseResult, Stats } from './core/types'
import { audioContext, safeStorage } from './platform'
import type { EditorSession } from './components/editor/session'
import SetupScreen from './components/screens/SetupScreen.vue'
import CalibrationScreen from './components/screens/CalibrationScreen.vue'
import GameScreen from './components/screens/GameScreen.vue'
import ResultsScreen from './components/screens/ResultsScreen.vue'
import EditorScreen from './components/screens/EditorScreen.vue'
import EditorStartScreen from './components/screens/EditorStartScreen.vue'

type Screen = 'setup' | 'calibration' | 'game' | 'results' | 'editor-start' | 'editor'

const screen = ref<Screen>('setup')
const audioState = ref<AudioState>('none')
const audioName = ref<string | null>(null)
const buffer = shallowRef<AudioBuffer | null>(null)
const chartName = ref<string | null>(null)
const chartResult = shallowRef<ParseResult | null>(null)
const offset = ref(loadOffset(safeStorage))
const metronome = ref(loadMetronome(safeStorage))
const lastStats = shallowRef<Stats | null>(null)
const runId = ref(0)

/** Teste do editor em andamento: chart do rascunho e posição inicial. */
const playtest = shallowRef<{ chart: Chart; fromMs: number } | null>(null)
const editorSession = shallowRef<EditorSession | null>(null)
const savedDraft = shallowRef<Draft | null>(null)

const status = computed(() =>
  setupStatus({
    audio: audioState.value,
    durationMs: buffer.value ? buffer.value.duration * 1000 : null,
    chart: chartResult.value,
  }),
)
const chart = computed(() => (chartResult.value?.ok ? chartResult.value.chart : null))
const gameChart = computed(() => playtest.value?.chart ?? chart.value)

async function onAudioFile(file: File) {
  audioName.value = file.name
  audioState.value = 'loading'
  buffer.value = null
  try {
    buffer.value = await audioContext().decodeAudioData(await file.arrayBuffer())
    audioState.value = 'ready'
  } catch {
    audioState.value = 'error'
  }
}

async function onChartFile(file: File) {
  chartName.value = file.name
  chartResult.value = parseChart(await file.text())
}

function onOffsetChange(value: number) {
  offset.value = saveOffset(safeStorage, value)
}

function onMetronomeChange(on: boolean) {
  metronome.value = on
  saveMetronome(safeStorage, on)
}

function play() {
  if (!status.value.canPlay) return
  playtest.value = null
  runId.value++
  screen.value = 'game'
}

function replay() {
  runId.value++
  screen.value = 'game'
}

function onCalibrationDone(value: number | null) {
  if (value !== null) onOffsetChange(value)
  screen.value = 'setup'
}

function onFinished(stats: Stats) {
  lastStats.value = stats
  screen.value = 'results'
}

function onGameExit(stats: Stats) {
  if (playtest.value) onFinished(stats)
  else screen.value = 'setup'
}

// --- Editor ------------------------------------------------------------------

function openEditor() {
  if (!canOpenEditor(audioState.value)) return
  savedDraft.value = loadDraft(safeStorage)
  if (savedDraft.value) screen.value = 'editor-start'
  else startEditor(chart.value ? draftFromChart(chart.value) : emptyDraft())
}

function startEditor(draft: Draft) {
  saveDraft(safeStorage, draft)
  editorSession.value = { history: new History(draft), cursorMs: 0, pxPerSec: 100 }
  screen.value = 'editor'
}

function onPlaytest(c: Chart, fromMs: number) {
  playtest.value = { chart: c, fromMs }
  runId.value++
  screen.value = 'game'
}

function backToEditor() {
  playtest.value = null
  screen.value = 'editor'
}
</script>

<template>
  <SetupScreen
    v-if="screen === 'setup'"
    :audio-state="audioState"
    :audio-name="audioName"
    :chart-name="chartName"
    :chart="chart"
    :chart-invalid="chartResult?.ok === false"
    :status="status"
    :offset="offset"
    :metronome="metronome"
    :can-edit="canOpenEditor(audioState)"
    @audio-file="onAudioFile"
    @chart-file="onChartFile"
    @offset-change="onOffsetChange"
    @metronome-change="onMetronomeChange"
    @calibrate="screen = 'calibration'"
    @play="play"
    @editor="openEditor"
  />
  <CalibrationScreen v-else-if="screen === 'calibration'" :ctx="audioContext()" @done="onCalibrationDone" />
  <GameScreen
    v-else-if="screen === 'game' && buffer && gameChart"
    :key="runId"
    :ctx="audioContext()"
    :buffer="buffer"
    :chart="gameChart"
    :offset="offset"
    :start-ms="playtest?.fromMs ?? 0"
    :metronome="metronome"
    @finished="onFinished"
    @restart="replay"
    @exit="onGameExit"
  />
  <ResultsScreen
    v-else-if="screen === 'results' && lastStats"
    :stats="lastStats"
    :title="gameChart?.meta.title"
    :playtest="!!playtest"
    @again="replay"
    @change-files="screen = 'setup'"
    @back-to-editor="backToEditor"
  />
  <EditorStartScreen
    v-else-if="screen === 'editor-start' && savedDraft"
    :saved="savedDraft"
    :has-chart="!!chart"
    @resume="startEditor(savedDraft)"
    @fresh="startEditor(chart ? draftFromChart(chart) : emptyDraft())"
    @cancel="screen = 'setup'"
  />
  <EditorScreen
    v-else-if="screen === 'editor' && buffer && editorSession"
    :ctx="audioContext()"
    :buffer="buffer"
    :session="editorSession"
    :offset="offset"
    @exit="screen = 'setup'"
    @playtest="onPlaytest"
  />
</template>
