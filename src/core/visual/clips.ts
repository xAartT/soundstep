import { snapperFor } from '../editor/grid'
import type { Draft } from '../editor/types'
import { barMs } from '../tempo'
import type { LayerType, VisualClip, VisualLayer } from '../types'
import { canAddLayer, layersOf, NEW_LAYER, withLayers } from './edit'
import { MAX_ACTIVE_LAYERS, MAX_LAYERS, MIN_CLIP_MS, overloadedAt } from './limits'

export { overloadedAt } from './limits'

/** Posição de um trecho: camada e índice dele na camada. */
export interface ClipRef {
  layer: number
  clip: number
}

type Refused = { ok: false; message: string }
export type ClipResult = { ok: true; draft: Draft; ref: ClipRef } | Refused
export type LayerResult = { ok: true; draft: Draft } | Refused

const TOO_MANY: Refused = { ok: false, message: `No máximo ${MAX_ACTIVE_LAYERS} camadas ao mesmo tempo` }
const NO_ROOM: Refused = { ok: false, message: 'Não cabe um trecho aqui' }

const NEW_CLIP_BARS = 4
/** Duração de um trecho novo sem BPM. */
const NEW_CLIP_MS = 4000
const NEW_CLIP_FADE_MS = 300

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const clipsOf = (draft: Draft, layer: number): VisualClip[] => layersOf(draft)[layer]?.clips ?? []
export const clipAt = (draft: Draft, ref: ClipRef): VisualClip | undefined => clipsOf(draft, ref.layer)[ref.clip]

function snapped(draft: Draft, ms: number): number {
  const snap = snapperFor(draft, 'visual')
  return snap ? snap(ms) : Math.round(ms)
}

/** Troca os trechos da camada; sem nenhum, ela vale para a música toda. */
function withClips(draft: Draft, index: number, clips: VisualClip[]): Draft {
  return withLayers(
    draft,
    layersOf(draft).map((l, i): VisualLayer => {
      if (i !== index) return l
      const { clips: _, ...rest } = l
      return clips.length > 0 ? { ...rest, clips } : rest
    }),
  )
}

function checked(draft: Draft, ref: ClipRef): ClipResult {
  return overloadedAt(layersOf(draft)) === null ? { ok: true, draft, ref } : TOO_MANY
}

/** Troca um trecho; devolve o mesmo rascunho se nada muda. */
function replaceClip(draft: Draft, ref: ClipRef, next: VisualClip): Draft {
  const old = clipAt(draft, ref)
  if (!old || (Object.keys(next) as (keyof VisualClip)[]).every((k) => next[k] === old[k])) return draft
  return withClips(
    draft,
    ref.layer,
    clipsOf(draft, ref.layer).map((c, i) => (i === ref.clip ? next : c)),
  )
}

/** Espaço livre em volta do trecho: até os vizinhos, ou 0 e o fim da música. */
function room(draft: Draft, ref: ClipRef, durationMs: number): [number, number] {
  const clips = clipsOf(draft, ref.layer)
  return [clips[ref.clip - 1]?.endMs ?? 0, clips[ref.clip + 1]?.startMs ?? durationMs]
}

/** Cria um trecho a partir de `atMs`. */
export function addClip(draft: Draft, layer: number, atMs: number, durationMs: number): ClipResult {
  const clips = clipsOf(draft, layer)
  const at = clamp(Math.round(atMs), 0, durationMs)
  if (clips.some((c) => at >= c.startMs && at < c.endMs)) return NO_ROOM
  const index = clips.filter((c) => c.endMs <= at).length
  const lo = clips[index - 1]?.endMs ?? 0
  const hi = clips[index]?.startMs ?? durationMs
  const onGrid = clamp(snapped(draft, at), lo, hi)
  // O encaixe não tira o espaço que havia no ponto escolhido.
  const startMs = hi - onGrid >= MIN_CLIP_MS ? onGrid : at
  const length = draft.tempo ? NEW_CLIP_BARS * barMs(draft.tempo) : NEW_CLIP_MS
  const endMs = Math.min(hi, Math.round(startMs + length))
  if (endMs - startMs < MIN_CLIP_MS) return NO_ROOM
  const clip = { startMs, endMs, fadeInMs: NEW_CLIP_FADE_MS, fadeOutMs: NEW_CLIP_FADE_MS }
  return checked(withClips(draft, layer, [...clips.slice(0, index), clip, ...clips.slice(index)]), { layer, clip: index })
}

/** Leva o início do trecho para `startMs`, sem mudar a duração. */
export function moveClip(draft: Draft, ref: ClipRef, startMs: number, durationMs: number): ClipResult {
  const clip = clipAt(draft, ref)
  if (!clip) return { ok: true, draft, ref }
  const [lo, hi] = room(draft, ref, durationMs)
  const length = clip.endMs - clip.startMs
  const start = clamp(snapped(draft, startMs), lo, hi - length)
  return checked(replaceClip(draft, ref, { ...clip, startMs: start, endMs: start + length }), ref)
}

/** Leva uma borda do trecho para `ms`; a outra fica onde está. */
export function resizeClip(
  draft: Draft,
  ref: ClipRef,
  edge: 'start' | 'end',
  ms: number,
  durationMs: number,
): ClipResult {
  const clip = clipAt(draft, ref)
  if (!clip) return { ok: true, draft, ref }
  const [lo, hi] = room(draft, ref, durationMs)
  const at = snapped(draft, ms)
  const next =
    edge === 'start'
      ? { ...clip, startMs: clamp(at, lo, clip.endMs - MIN_CLIP_MS) }
      : { ...clip, endMs: clamp(at, clip.startMs + MIN_CLIP_MS, hi) }
  return checked(replaceClip(draft, ref, next), ref)
}

export function setClipFade(
  draft: Draft,
  ref: ClipRef,
  change: Partial<Pick<VisualClip, 'fadeInMs' | 'fadeOutMs'>>,
): Draft {
  const clip = clipAt(draft, ref)
  return clip ? replaceClip(draft, ref, { ...clip, ...change }) : draft
}

/** Apaga o trecho; sem nenhum, a camada volta a valer para a música toda. */
export function removeClip(draft: Draft, ref: ClipRef): LayerResult {
  const clips = clipsOf(draft, ref.layer).filter((_, i) => i !== ref.clip)
  return checked(withClips(draft, ref.layer, clips), ref)
}

/** Adiciona uma camada na frente; se não couber na música toda, com um trecho em `atMs`. */
export function insertLayer(draft: Draft, type: LayerType, atMs: number, durationMs: number): LayerResult {
  if (!canAddLayer(draft)) return { ok: false, message: `No máximo ${MAX_LAYERS} camadas` }
  const layers: VisualLayer[] = [...layersOf(draft), { type, ...NEW_LAYER }]
  const next = withLayers(draft, layers)
  return overloadedAt(layers) === null ? { ok: true, draft: next } : addClip(next, layers.length - 1, atMs, durationMs)
}
