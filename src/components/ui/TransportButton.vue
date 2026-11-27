<script setup lang="ts">
/** Botão no estilo de transporte de aparelho de som. */
withDefaults(
  defineProps<{
    icon?: 'play' | 'restart' | 'stop' | 'none'
    variant?: 'primary' | 'quiet'
    size?: 'normal' | 'large'
    disabled?: boolean
  }>(),
  { icon: 'none', variant: 'primary', size: 'normal', disabled: false },
)
</script>

<template>
  <button class="transport" :class="[variant, size]" :disabled="disabled">
    <svg v-if="icon !== 'none'" class="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path v-if="icon === 'play'" d="M4 2.5v11l9.5-5.5z" />
      <rect v-else-if="icon === 'stop'" x="3" y="3" width="10" height="10" rx="1" />
      <path
        v-else
        d="M8 2.5a5.5 5.5 0 1 1-5.2 3.7l1.9.6A3.5 3.5 0 1 0 8 4.5V7L3.8 3.6 8 0z"
      />
    </svg>
    <span><slot /></span>
  </button>
</template>

<style scoped>
.transport {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  border: 0;
  border-radius: 10px;
  padding: 0.65em 1.3em;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.06s ease, box-shadow 0.06s ease;
}
.primary {
  color: var(--bg);
  background: var(--flame);
  box-shadow: 0 4px 0 color-mix(in srgb, var(--flame) 45%, var(--bg));
}
.primary:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 color-mix(in srgb, var(--flame) 45%, var(--bg));
}
.quiet {
  color: var(--text);
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--line), 0 3px 0 var(--line);
}
.quiet:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: inset 0 0 0 1px var(--line), 0 1px 0 var(--line);
}
.large {
  font-size: 1.25rem;
  padding: 0.75em 1.8em;
}
.transport:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}
.icon {
  width: 1em;
  height: 1em;
  fill: currentColor;
}
</style>
