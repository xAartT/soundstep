import { describe, expect, it } from 'vitest'
import type { StorageLike } from '../offset'
import { draft, line } from './fixtures'
import { DRAFT_STORAGE_KEY, loadDraft, saveDraft } from './storage'

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = { ...initial }
  return {
    getItem: (k) => (k in data ? data[k]! : null),
    setItem: (k, v) => {
      data[k] = v
    },
  }
}

describe('rascunho salvo', () => {
  it('salva e recarrega o rascunho', () => {
    const storage = memoryStorage()
    const d = { ...draft([line(['a', 1000], ['b', null, false])], [[2, 1500]]), meta: { title: 'T', artist: '', creator: '' } }
    expect(saveDraft(storage, d)).toBe(true)
    expect(loadDraft(storage)).toEqual(d)
  })

  it('não há rascunho quando nada foi salvo', () => {
    expect(loadDraft(memoryStorage())).toBeNull()
  })

  it.each(['não é json', '{"a":1}', '{"meta":{},"lines":"x","notes":[]}', 'null'])(
    'descarta rascunho ilegível: %s',
    (raw) => {
      expect(loadDraft(memoryStorage({ [DRAFT_STORAGE_KEY]: raw }))).toBeNull()
    },
  )

  it('avisa quando não consegue salvar', () => {
    const failing: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(saveDraft(failing, draft())).toBe(false)
  })
})
