<script setup lang="ts">
import type { Judgment } from '../../core/types'

const LABELS: Record<Judgment, string> = { perfect: 'Perfect', good: 'Good', miss: 'Miss', stray: 'Perdido' }
defineProps<{ judgment: Judgment }>()
</script>

<template>
  <div class="flash" :class="judgment">{{ LABELS[judgment] }}</div>
</template>

<style scoped>
.flash {
  font-family: var(--font-display);
  font-size: clamp(1.8rem, 5vw, 2.6rem);
  line-height: 1;
  pointer-events: none;
  animation: rise 0.4s ease-out forwards;
}
.perfect {
  color: var(--perfect);
}
.good {
  color: var(--good);
}
.miss {
  color: var(--miss);
}
.stray {
  color: var(--stray);
}
@keyframes rise {
  from {
    transform: translateY(8px) rotate(-4deg) scale(1.15);
    opacity: 1;
  }
  to {
    transform: translateY(-10px) rotate(-4deg) scale(1);
    opacity: 0;
  }
}
</style>
