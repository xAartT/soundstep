<script setup lang="ts">
import { ref, watch } from 'vue'

/** Fader horizontal de mesa de som. Emite `commit` ao soltar. */
const props = withDefaults(defineProps<{ modelValue: number; min: number; max: number; label: string; unit?: string }>(), {
  unit: '',
})
const emit = defineEmits<{ commit: [value: number] }>()

const local = ref(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (local.value = v),
)

const format = (v: number) => `${v > 0 ? '+' : ''}${v}${props.unit ? ` ${props.unit}` : ''}`
</script>

<template>
  <div class="fader">
    <input
      v-model.number="local"
      type="range"
      :min="min"
      :max="max"
      step="1"
      :aria-label="label"
      :aria-valuetext="format(local)"
      @change="emit('commit', local)"
    />
    <output>{{ format(local) }}</output>
  </div>
</template>

<style scoped>
.fader {
  display: flex;
  align-items: center;
  gap: 1rem;
}
input {
  flex: 1;
  appearance: none;
  height: 34px;
  margin: 0;
  background:
    linear-gradient(var(--line), var(--line)) center / 100% 4px no-repeat,
    linear-gradient(var(--dim), var(--dim)) center / 2px 18px no-repeat,
    repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px 10%) center / 100% 10px no-repeat;
  cursor: pointer;
}
input::-webkit-slider-thumb {
  appearance: none;
  width: 18px;
  height: 32px;
  border-radius: 4px;
  background: linear-gradient(var(--text), var(--text)) center / 100% 2px no-repeat, var(--amber);
  box-shadow: 0 2px 0 color-mix(in srgb, var(--amber) 45%, var(--bg));
}
input::-moz-range-thumb {
  width: 18px;
  height: 32px;
  border: 0;
  border-radius: 4px;
  background: linear-gradient(var(--text), var(--text)) center / 100% 2px no-repeat, var(--amber);
}
output {
  min-width: 5.5ch;
  text-align: right;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
