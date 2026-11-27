<script setup lang="ts">
/** Disco de vinil com selo em faixas da paleta; gira quando `spinning`. */
defineProps<{ title?: string; artist?: string; spinning?: boolean }>()
</script>

<template>
  <div class="vinyl" :class="{ spinning }" role="img" :aria-label="title ? `Disco: ${title}` : 'Disco sem chart'">
    <div class="grooves" />
    <div class="label">
      <span class="title">{{ title ?? 'sem chart' }}</span>
      <span v-if="artist" class="artist">{{ artist }}</span>
      <span class="hole" />
    </div>
  </div>
</template>

<style scoped>
.vinyl {
  --size: min(240px, 60vw);
  position: relative;
  width: var(--size);
  aspect-ratio: 1;
  border-radius: 50%;
  background: repeating-radial-gradient(
    circle at center,
    color-mix(in srgb, var(--text) 4%, var(--bg)) 0 2px,
    color-mix(in srgb, var(--text) 9%, var(--bg)) 2px 3px
  );
  box-shadow: 0 0 0 1px var(--line);
  display: grid;
  place-items: center;
}
.grooves {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(
    from 30deg,
    transparent 0 12%,
    color-mix(in srgb, var(--text) 10%, transparent) 16%,
    transparent 22% 62%,
    color-mix(in srgb, var(--text) 7%, transparent) 66%,
    transparent 72%
  );
}
.label {
  position: relative;
  width: 40%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: linear-gradient(
    180deg,
    var(--amber) 0 20%,
    var(--orange) 20% 40%,
    var(--flame) 40% 60%,
    var(--crimson) 60% 80%,
    var(--plum) 80% 100%
  );
  display: grid;
  grid-template-rows: 1fr 14% 1fr;
  justify-items: center;
  text-align: center;
  padding: 0 7%;
  color: var(--bg);
  overflow: hidden;
}
.title {
  font-family: var(--font-display);
  grid-row: 1;
  align-self: end;
  font-size: calc(var(--size) * 0.042);
  line-height: 1.05;
  max-width: 100%;
  overflow-wrap: normal;
  width: 100%;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.artist {
  grid-row: 3;
  align-self: start;
  font-size: calc(var(--size) * 0.04);
  font-weight: 700;
  color: var(--text);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hole {
  position: absolute;
  width: 7%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--bg);
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
}
.spinning {
  animation: spin 1.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
