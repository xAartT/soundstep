<script setup lang="ts">
import type { Draft } from '../../core/editor/types'
import type { Selection } from './selection'

defineProps<{ draft: Draft; selection: Selection | null; pointer: { line: number; word: number } | null }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <div class="words">
    <p v-if="draft.lines.length === 0" class="dim empty">Cole a letra ao lado para ver as palavras aqui.</p>
    <p v-for="(line, li) in draft.lines" :key="li" class="line">
      <button
        v-for="(word, wi) in line.words"
        :key="wi"
        type="button"
        class="word"
        :class="{
          input: word.input,
          timed: word.input && word.timeMs !== null,
          selected: selection?.kind === 'word' && selection.ref.line === li && selection.ref.word === wi,
          pointer: pointer?.line === li && pointer.word === wi,
        }"
        :title="word.input ? (word.timeMs === null ? 'sem tempo' : `${word.timeMs} ms`) : 'sem input'"
        @click="emit('select', { kind: 'word', ref: { line: li, word: wi } })"
      >
        {{ word.text }}
      </button>
    </p>
  </div>
</template>

<style scoped>
.words {
  display: grid;
  gap: 0.35rem;
  align-content: start;
  max-height: 260px;
  overflow: auto;
  padding-right: 0.25rem;
}
.empty {
  margin: 0;
}
.line {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.word {
  border: 0;
  border-radius: 6px;
  padding: 0.1rem 0.45rem;
  background: transparent;
  color: var(--dim);
  cursor: pointer;
}
.word.input {
  color: var(--vocal-pending);
  font-weight: 700;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vocal-pending) 55%, transparent);
  background-image: repeating-linear-gradient(
    -45deg,
    color-mix(in srgb, var(--vocal-pending) 10%, transparent) 0 4px,
    transparent 4px 8px
  );
}
.word.timed {
  background: color-mix(in srgb, var(--vocal-pending) 16%, transparent);
  box-shadow: none;
}
.word.pointer {
  box-shadow: 0 0 0 2px var(--flame);
}
.word.selected {
  background: var(--vocal-pending);
  color: var(--bg);
}
</style>
