<script setup lang="ts">
/** Barra de progresso da música, como o contador de uma fita. */
defineProps<{ percent: number }>()
</script>

<template>
  <div class="progress" role="progressbar" aria-label="Progresso da música" :aria-valuenow="Math.round(percent)">
    <div class="track">
      <div class="fill" :style="{ clipPath: `inset(0 ${100 - percent}% 0 0)` }" />
    </div>
    <span class="count">{{ Math.floor(percent) }}%</span>
  </div>
</template>

<style scoped>
.progress {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.track {
  position: relative;
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--line);
  overflow: hidden;
}
.fill {
  position: absolute;
  inset: 0;
  background: var(--progress-gradient);
}
.count {
  min-width: 4ch;
  text-align: right;
  font-weight: 700;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
  color: var(--dim);
}
</style>
