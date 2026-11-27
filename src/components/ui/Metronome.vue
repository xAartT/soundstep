<script setup lang="ts">
/** Metrônomo de pêndulo; `angle` em graus, `pulse` muda a cada toque. */
defineProps<{ angle: number; pulse: number }>()
</script>

<template>
  <svg class="metronome" viewBox="0 0 120 150" aria-hidden="true">
    <path class="body" d="M42 8h36l30 134H12z" />
    <path class="face" d="M48 22h24l20 96H28z" />
    <g :style="{ transform: `rotate(${angle}deg)` }" class="arm">
      <line x1="60" y1="118" x2="60" y2="20" />
      <rect :key="pulse" class="weight" :class="{ tap: pulse > 0 }" x="51" y="44" width="18" height="14" rx="3" />
    </g>
    <circle class="pivot" cx="60" cy="118" r="4" />
  </svg>
</template>

<style scoped>
.metronome {
  width: 150px;
  height: auto;
  overflow: visible;
}
.body {
  fill: var(--surface);
  stroke: var(--line);
  stroke-width: 2;
  stroke-linejoin: round;
}
.face {
  fill: color-mix(in srgb, var(--text) 3%, var(--bg));
}
.arm {
  transform-origin: 60px 118px;
}
.arm line {
  stroke: var(--text);
  stroke-width: 3;
  stroke-linecap: round;
}
.weight {
  fill: var(--amber);
  transform-box: fill-box;
  transform-origin: center;
}
.weight.tap {
  animation: tap 0.2s ease-out;
}
.pivot {
  fill: var(--flame);
}
@keyframes tap {
  from {
    fill: var(--flame);
    transform: scale(1.35);
  }
}
</style>
