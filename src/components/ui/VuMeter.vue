<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

/** VU meter analógico; `value` de 0 a 100. A agulha sobe ao montar. */
const props = defineProps<{ value: number }>()

const shown = ref(0)
onMounted(() => requestAnimationFrame(() => (shown.value = props.value)))

const CX = 110
const CY = 110
const R = 88
const point = (pct: number, r: number) => {
  const a = Math.PI - (pct / 100) * Math.PI
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const
}
const arc = (from: number, to: number) => {
  const [x1, y1] = point(from, R)
  const [x2, y2] = point(to, R)
  return `M${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2}`
}
const segments = [
  { from: 0, to: 20, color: 'var(--plum)' },
  { from: 20, to: 40, color: 'var(--crimson)' },
  { from: 40, to: 60, color: 'var(--flame)' },
  { from: 60, to: 80, color: 'var(--orange)' },
  { from: 80, to: 100, color: 'var(--amber)' },
]
const ticks = Array.from({ length: 11 }, (_, i) => i * 10)
const needle = computed(() => -90 + (Math.min(100, Math.max(0, shown.value)) / 100) * 180)
</script>

<template>
  <svg class="vu" viewBox="0 0 220 130" role="img" :aria-label="`Acurácia ${value.toFixed(1)}%`">
    <path v-for="s in segments" :key="s.from" :d="arc(s.from, s.to)" :stroke="s.color" class="band" />
    <g v-for="t in ticks" :key="t">
      <line
        :x1="point(t, R - 10)[0]"
        :y1="point(t, R - 10)[1]"
        :x2="point(t, R - (t % 50 === 0 ? 22 : 16))[0]"
        :y2="point(t, R - (t % 50 === 0 ? 22 : 16))[1]"
        class="tick"
      />
    </g>
    <text :x="point(8, R - 34)[0]" :y="point(8, R - 34)[1] + 4" class="scale">0</text>
    <text :x="point(50, R - 32)[0]" :y="point(50, R - 32)[1] + 4" class="scale">50</text>
    <text :x="point(92, R - 34)[0]" :y="point(92, R - 34)[1] + 4" class="scale">100</text>
    <g class="needle" :style="{ transform: `rotate(${needle}deg)` }">
      <line :x1="CX" :y1="CY" :x2="CX" :y2="CY - R + 4" />
    </g>
    <circle :cx="CX" :cy="CY" r="6" class="hub" />
  </svg>
</template>

<style scoped>
.vu {
  width: 100%;
  max-width: 360px;
  overflow: visible;
}
.band {
  fill: none;
  stroke-width: 8;
}
.tick {
  stroke: var(--dim);
  stroke-width: 1.5;
}
.scale {
  fill: var(--dim);
  font-size: 10px;
  text-anchor: middle;
}
.needle {
  transform-origin: 110px 110px;
  transition: transform 1.4s cubic-bezier(0.2, 1.4, 0.4, 1);
}
.needle line {
  stroke: var(--text);
  stroke-width: 2.5;
  stroke-linecap: round;
}
.hub {
  fill: var(--flame);
}
</style>
