<script setup lang="ts">
/** Linha de escolha de arquivo com estado. */
defineProps<{
  label: string
  accept: string
  fileName: string | null
  status: 'empty' | 'loading' | 'ready' | 'error'
  detail?: string
}>()
const emit = defineEmits<{ file: [file: File] }>()

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('file', file)
}
</script>

<template>
  <div class="slot">
    <span class="led" :class="status" aria-hidden="true" />
    <div class="info">
      <strong>{{ label }}</strong>
      <span class="dim name">{{ fileName ?? 'nenhum arquivo' }}</span>
      <span v-if="detail" class="detail">{{ detail }}</span>
    </div>
    <label class="choose">
      {{ fileName ? 'Trocar' : 'Escolher' }}
      <input type="file" :accept="accept" @change="pick" />
    </label>
  </div>
</template>

<style scoped>
.slot {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 0.9rem;
  padding: 0.85rem 0;
  border-bottom: 1px solid var(--line);
}
.led {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--line);
}
.led.loading {
  background: var(--orange);
  animation: blink 0.6s steps(2) infinite;
}
.led.ready {
  background: var(--amber);
  box-shadow: 0 0 10px var(--amber);
}
.led.error {
  background: var(--crimson);
  box-shadow: 0 0 10px var(--crimson);
}
.info {
  display: grid;
  min-width: 0;
}
.name {
  font-size: 0.9rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail {
  font-size: 0.9rem;
}
.choose {
  position: relative;
  font-weight: 700;
  padding: 0.45em 1em;
  border-radius: 8px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line);
  cursor: pointer;
}
.choose:focus-within {
  outline: 2px solid var(--amber);
  outline-offset: 3px;
}
.choose input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
@keyframes blink {
  50% {
    opacity: 0.2;
  }
}
</style>
