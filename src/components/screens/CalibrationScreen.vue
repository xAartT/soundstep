<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { calibrationClicks, computeCalibration, type CalibrationResult } from '../../core/calibration'
import { scheduleClick } from '../../platform'
import Metronome from '../ui/Metronome.vue'
import TransportButton from '../ui/TransportButton.vue'

const props = defineProps<{ ctx: AudioContext }>()
const emit = defineEmits<{ done: [offset: number | null] }>()

const WARMUP = 4
const SWING_DEG = 26
const phase = ref<'idle' | 'running' | 'result'>('idle')
const taps = ref(0)
const angle = ref(0)
const result = ref<CalibrationResult | null>(null)

const clicks = calibrationClicks()
const lastClickMs = clicks[clicks.length - 1] ?? 0
let t0 = 0
let tapTimes: number[] = []
let timer: ReturnType<typeof setTimeout> | undefined
let raf = 0

function swing() {
  raf = requestAnimationFrame(swing)
  const ms = (props.ctx.currentTime - t0) * 1000
  // Extremos do pêndulo coincidem com os cliques (a cada 500 ms).
  angle.value = ms < 0 || ms > lastClickMs ? 0 : -SWING_DEG * Math.cos((Math.PI * ms) / 500)
}

async function start() {
  await props.ctx.resume()
  tapTimes = []
  taps.value = 0
  result.value = null
  t0 = props.ctx.currentTime + 0.8
  clicks.forEach((ms, i) => scheduleClick(props.ctx, t0 + ms / 1000, i < WARMUP))
  phase.value = 'running'
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(swing)
  timer = setTimeout(finish, 800 + lastClickMs + 700)
}

function finish() {
  cancelAnimationFrame(raf)
  angle.value = 0
  result.value = computeCalibration(clicks, tapTimes)
  phase.value = 'result'
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== ' ') return
  event.preventDefault()
  if (phase.value !== 'running' || event.repeat) return
  tapTimes.push((props.ctx.currentTime - t0) * 1000)
  taps.value++
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  clearTimeout(timer)
  cancelAnimationFrame(raf)
})
</script>

<template>
  <main class="calibration">
    <Metronome :angle="angle" :pulse="taps" />

    <div class="text" aria-live="polite">
      <template v-if="phase === 'idle'">
        <h1>Calibrar a latência</h1>
        <p class="dim">
          O metrônomo vai bater 16 vezes. As 4 primeiras batidas, mais agudas, são para pegar o ritmo. Aperte
          <kbd>espaço</kbd> junto com cada batida.
        </p>
      </template>
      <template v-else-if="phase === 'running'">
        <h1>Acompanhe o metrônomo</h1>
        <p class="dim">{{ taps }} toques</p>
      </template>
      <template v-else-if="result?.ok">
        <h1>{{ result.offsetMs > 0 ? '+' : '' }}{{ result.offsetMs }} ms</h1>
        <p class="dim">É o offset que compensa a sua latência. Use este valor?</p>
      </template>
      <template v-else-if="result">
        <h1>Não deu para medir</h1>
        <p class="dim">{{ result.message }}.</p>
      </template>
    </div>

    <div class="actions">
      <template v-if="phase === 'idle'">
        <TransportButton icon="play" @click="start">Começar</TransportButton>
        <TransportButton variant="quiet" @click="emit('done', null)">Voltar</TransportButton>
      </template>
      <template v-else-if="result?.ok">
        <TransportButton @click="emit('done', result.offsetMs)">Usar este valor</TransportButton>
        <TransportButton variant="quiet" @click="emit('done', null)">Descartar</TransportButton>
      </template>
      <template v-else-if="result">
        <TransportButton icon="restart" @click="start">Tentar de novo</TransportButton>
        <TransportButton variant="quiet" @click="emit('done', null)">Voltar</TransportButton>
      </template>
    </div>
  </main>
</template>

<style scoped>
.calibration {
  min-height: 100%;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 1.75rem;
  padding: 2rem 1rem;
  text-align: center;
}
.text {
  max-width: 44ch;
  min-height: 7.5rem;
}
h1 {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(1.8rem, 5vw, 2.6rem);
  line-height: 1.1;
  margin: 0 0 0.5rem;
  color: var(--amber);
}
p {
  margin: 0;
}
.actions {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  justify-content: center;
  min-height: 3rem;
}
</style>
