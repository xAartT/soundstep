<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { GameClock, LEAD_IN_SEC } from '../../core/clock'
import { Judge } from '../../core/judge'
import { classifyKey } from '../../core/keys'
import { buildInputs } from '../../core/chart'
import { playtestInputs } from '../../core/editor/entry'
import { groupWords } from '../../core/lane'
import { ClickScheduler } from '../../core/metronome'
import { judgedTime } from '../../core/offset'
import { progressPercent } from '../../core/progress'
import type { Chart, JudgeEvent, Judgment, Stats } from '../../core/types'
import type { TrainingLap } from './training'
import { EFFECTS_BEHIND_LANE } from '../../core/visual/backdrop'
import { layersForMode, type EffectsMode } from '../../core/visual/preference'
import { comboLevel, JudgmentPulse } from '../../core/visual/reaction'
import { cancelClick, createAnalyser, scheduleClick } from '../../platform'
import EffectsCanvas from '../game/EffectsCanvas.vue'
import JudgmentFlash from '../game/JudgmentFlash.vue'
import Lane from '../game/Lane.vue'
import ProgressTrack from '../game/ProgressTrack.vue'
import TransportButton from '../ui/TransportButton.vue'

const props = defineProps<{
  ctx: AudioContext
  buffer: AudioBuffer
  chart: Chart
  offset: number
  /** Posição do áudio onde o jogo começa (Testar do cursor). */
  startMs?: number
  /** Toca o metrônomo (só em chart com tempo). */
  metronome?: boolean
  /** Ponto do arquivo de áudio que toca em `startMs` (padrão: o próprio startMs). */
  audioOffsetMs?: number
  /** Velocidade do áudio (o tom muda junto). */
  playbackRate?: number
  /** Tempo de jogo em que a partida termina (padrão: fim do áudio). */
  endMs?: number
  /** Volta do Modo Treino; muda o HUD e o menu de pausa. */
  training?: TrainingLap
  /** Preferência do jogador para os efeitos visuais do mapa. */
  effects: EffectsMode
}>()

const emit = defineEmits<{
  finished: [stats: Stats]
  restart: []
  exit: [stats: Stats]
  changeSection: []
}>()

const FEEDBACK_MS = 400
const METRONOME_LOOKAHEAD_MS = 250

const startMs = props.startMs ?? 0
const inputs = playtestInputs(props.chart, startMs)
const notes = inputs.filter((i) => i.kind === 'note')
// Agrupa com todos os inputs do chart; os anteriores ao início já estão fora da pista.
const groups = groupWords(props.chart, buildInputs(props.chart))
const judge = new Judge(inputs)
const clock = new GameClock(() => props.ctx.currentTime)
const durationMs = props.endMs ?? props.buffer.duration * 1000
const percent = (n: number) => `${n.toFixed(1)}%`

const now = ref(startMs - LEAD_IN_SEC * 1000)
const paused = ref(false)
const stats = shallowRef<Stats>(judge.stats())
const feedback = ref<{ judgment: Judgment; id: number } | null>(null)
const lane = ref<InstanceType<typeof Lane>>()

const layers = layersForMode(props.chart.visual, props.effects)
const effectsCanvas = ref<InstanceType<typeof EffectsCanvas>>()
const analyser = layers.length ? createAnalyser(props.ctx) : null
const pulse = new JudgmentPulse()
const panelCover = `${(1 - EFFECTS_BEHIND_LANE) * 100}%`

const pressed = new Set<number>()
let pressedLetter: string | null = null
const flashes = new Map<number, { judgment: Judgment; at: number }>()
let source: AudioBufferSourceNode | null = null
let clicks: ClickScheduler<OscillatorNode> | null = null
let raf = 0
let feedbackTimer: ReturnType<typeof setTimeout> | undefined
let feedbackId = 0
let ended = false
let toggling = false

/** Tempo de jogo já descontado o offset: base de julgamento e de desenho. */
const gameTime = () => judgedTime(clock.timeMs(), props.offset)

const progress = computed(() => progressPercent(now.value, durationMs))
const countdown = computed(() => (now.value < startMs ? Math.ceil((startMs - now.value) / 500) : 0))

function showFeedback(event: JudgeEvent) {
  pulse.record(event.judgment, gameTime())
  feedback.value = { judgment: event.judgment, id: ++feedbackId }
  clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => (feedback.value = null), FEEDBACK_MS)
}

/** Coluna da tecla: 0 = voz (letras), 1–7 = notas. */
const columnOf = (key: string) => (/^[1-7]$/.test(key) ? Number(key) : /^[a-z]$/i.test(key) ? 0 : null)

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (!event.repeat) void togglePause()
    return
  }
  const key = classifyKey(event)
  if (key === null) return
  event.preventDefault()
  if (paused.value || ended) return
  const result = judge.press(key, gameTime())
  const column = columnOf(key)
  if (column !== null) {
    pressed.add(column)
    if (column === 0) pressedLetter = key
    flashes.set(column, { judgment: result.judgment, at: performance.now() })
  }
  stats.value = judge.stats()
  showFeedback(result)
}

function onKeyUp(event: KeyboardEvent) {
  const column = columnOf(event.key)
  if (column === null) return
  if (column === 0) {
    if (pressedLetter !== event.key.toLowerCase()) return
    pressedLetter = null
  }
  pressed.delete(column)
}

function onBlur() {
  if (!paused.value) void togglePause()
}

async function togglePause() {
  if (toggling || ended) return
  toggling = true
  try {
    if (paused.value) {
      clock.resume()
      paused.value = false
      await props.ctx.resume()
    } else {
      paused.value = true
      pressed.clear()
      pressedLetter = null
      await props.ctx.suspend()
      clock.pause()
    }
  } finally {
    toggling = false
  }
}

function finish() {
  ended = true
  clicks?.stop()
  judge.finish()
  stats.value = judge.stats()
  emit('finished', judge.stats())
}

function frame() {
  raf = requestAnimationFrame(frame)
  if (!paused.value && !ended) {
    clicks?.advance(clock.timeMs())
    const t = gameTime()
    now.value = t
    const misses = judge.advance(t)
    if (misses.length) {
      stats.value = judge.stats()
      showFeedback(misses[misses.length - 1]!)
    }
    if (clock.timeMs() >= durationMs) {
      cancelAnimationFrame(raf)
      finish()
      return
    }
    effectsCanvas.value?.draw({
      t,
      tempo: props.chart.tempo,
      hit: pulse.level('hit', t),
      miss: pulse.level('miss', t),
      combo: comboLevel(stats.value.combo),
    })
  }
  lane.value?.draw({
    t: now.value,
    notes,
    groups,
    judgmentOf: (id) => judge.judgmentOf(id),
    pressed,
    pressedLetter,
    flashes,
    tempo: props.chart.tempo,
  })
}

function leave(action: 'restart' | 'exit' | 'changeSection') {
  ended = true
  clicks?.stop()
  if (action === 'restart') emit('restart')
  else if (action === 'changeSection') emit('changeSection')
  else emit('exit', judge.stats())
}

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  await props.ctx.resume()
  const t0 = props.ctx.currentTime
  clock.start(startMs)
  source = props.ctx.createBufferSource()
  source.buffer = props.buffer
  source.playbackRate.value = props.playbackRate ?? 1
  source.connect(props.ctx.destination)
  // Só a música passa pelo analisador; os cliques do metrônomo vão direto para a saída.
  if (analyser) source.connect(analyser)
  source.start(t0 + LEAD_IN_SEC, (props.audioOffsetMs ?? startMs) / 1000)
  if (props.metronome && props.chart.tempo) {
    // Os cliques seguem o áudio: a posição startMs toca em t0 + LEAD_IN_SEC, sem desconto do offset.
    clicks = new ClickScheduler(
      { tempo: props.chart.tempo, startMs, audioStartSec: t0 + LEAD_IN_SEC, lookaheadMs: METRONOME_LOOKAHEAD_MS },
      { play: (atSec, accent) => scheduleClick(props.ctx, atSec, accent), cancel: cancelClick },
    )
    clicks.advance(clock.timeMs())
  }
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onBlur)
  cancelAnimationFrame(raf)
  clearTimeout(feedbackTimer)
  clicks?.stop()
  try {
    source?.stop()
  } catch {
    // já parado
  }
  source?.disconnect()
  if (props.ctx.state === 'suspended') void props.ctx.resume()
})
</script>

<template>
  <main class="game" :class="{ 'with-effects': layers.length }" :style="{ '--panel-cover': panelCover }">
    <EffectsCanvas v-if="layers.length" ref="effectsCanvas" class="effects" :layers="layers" :analyser="analyser" />
    <header class="hud">
      <div class="feedback-slot">
        <JudgmentFlash v-if="feedback" :key="feedback.id" :judgment="feedback.judgment" />
      </div>
      <div class="combo" :class="{ off: stats.combo < 2 }" aria-live="off">
        <span class="combo-n">{{ stats.combo }}</span>
        <span class="dim">em sequência</span>
      </div>
      <div v-if="training" class="lap dim">
        <span>Treino a {{ Math.round(training.speed * 100) }}%</span>
        <span>Volta {{ training.lap }}</span>
        <span v-if="training.best !== null">Melhor {{ percent(training.best) }}</span>
      </div>
      <span class="acc dim" :class="{ alone: !training }">{{ stats.accuracy.toFixed(1) }}%</span>
    </header>

    <section class="stage">
      <Lane ref="lane" />
      <div v-if="countdown > 0" class="countdown">
        <span>{{ countdown }}</span>
        <p v-if="training?.previous" class="previous">
          <strong>Volta {{ training.lap - 1 }}: {{ percent(training.previous.accuracy) }}</strong>
          <span>{{ training.previous.perfect }} Perfect</span>
          <span>{{ training.previous.good }} Good</span>
          <span>{{ training.previous.miss }} Miss</span>
        </p>
      </div>
    </section>

    <ProgressTrack class="progress-bar" :percent="progress" />

    <div v-if="paused" class="pause">
      <div class="pause-menu">
        <h2>Pausa</h2>
        <TransportButton icon="play" @click="togglePause">Continuar</TransportButton>
        <TransportButton icon="restart" variant="quiet" @click="leave('restart')">
          {{ training ? 'Recomeçar volta' : 'Reiniciar' }}
        </TransportButton>
        <TransportButton v-if="training" variant="quiet" @click="leave('changeSection')">Trocar trecho</TransportButton>
        <TransportButton icon="stop" variant="quiet" @click="leave('exit')">Sair</TransportButton>
      </div>
    </div>
  </main>
</template>

<style scoped>
.game {
  height: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0.75rem 1rem 0.9rem;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 0.6rem;
}
.effects {
  position: fixed;
  inset: 0;
  z-index: -1;
}
.with-effects {
  /* Mantém os efeitos (z-index −1) na frente do fundo da página e atrás da partida. */
  isolation: isolate;
}
.with-effects .hud,
.with-effects .stage,
.with-effects .progress-bar {
  background: color-mix(in srgb, var(--surface) var(--panel-cover), transparent);
}
.with-effects .hud,
.with-effects .progress-bar {
  border-radius: 10px;
  padding-right: 0.75rem;
}
.with-effects .progress-bar {
  padding-left: 0.75rem;
}
.hud {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  min-height: 3.2rem;
}
.feedback-slot {
  /* Alinhado à linha de acerto, que fica logo depois da coluna de teclas. */
  width: clamp(9rem, 22vw, 14rem);
  padding-left: clamp(60px, 8vw, 84px);
}
.combo {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  line-height: 1;
}
.combo-n {
  font-family: var(--font-display);
  font-size: 2.2rem;
  color: var(--amber);
}
.combo .dim {
  font-size: 0.85rem;
}
.combo.off {
  visibility: hidden;
}
.lap {
  margin-left: auto;
  display: flex;
  gap: 1rem;
  font-weight: 700;
}
.acc.alone {
  margin-left: auto;
}
.acc {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.stage {
  position: relative;
  min-height: 0;
  max-height: 640px;
  border-radius: 12px;
  overflow: hidden;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
}
.countdown {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.5rem;
  font-family: var(--font-display);
  font-size: 6rem;
  color: var(--amber);
  text-shadow: 4px 4px 0 var(--crimson);
  pointer-events: none;
}
.previous {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.4rem 1rem;
  font-family: var(--font-text);
  font-size: 1.05rem;
  color: var(--text);
  text-shadow: none;
  padding: 0.5rem 1rem;
  border-radius: 10px;
  background: color-mix(in srgb, var(--bg) 80%, transparent);
}
.previous strong {
  color: var(--amber);
}
.pause {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  backdrop-filter: blur(6px);
}
.pause-menu {
  display: grid;
  gap: 0.75rem;
  min-width: 230px;
}
.pause-menu h2 {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 2.4rem;
  line-height: 1;
  margin: 0 0 0.75rem;
  text-align: center;
  color: var(--amber);
}
</style>
