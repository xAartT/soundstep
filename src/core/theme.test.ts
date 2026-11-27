import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getTheme } from './theme'

const PALETTE = ['#FFAB03', '#FC7F03', '#FC3903', '#D1024E', '#A6026C']
const NEUTRALS = ['#1A0D16', '#F5EDE6']

describe('tema', () => {
  it('atribui as cores da paleta aos papéis definidos', () => {
    expect(getTheme()).toEqual({
      bg: '#1A0D16',
      text: '#F5EDE6',
      vocalPending: '#FFAB03',
      note: '#FC7F03',
      timingLine: '#FC3903',
      perfect: '#FFAB03',
      good: '#FC7F03',
      miss: '#D1024E',
      stray: '#A6026C',
      progressGradient: PALETTE,
    })
  })

  it('não usa cor fora da paleta e dos dois neutros', () => {
    const { progressGradient, ...single } = getTheme()
    for (const color of [...Object.values(single), ...progressGradient]) {
      expect([...PALETTE, ...NEUTRALS]).toContain(color.toUpperCase())
    }
  })

  it('nenhum arquivo de src declara cor fora do módulo de tema', () => {
    const srcDir = join(__dirname, '..')
    const files: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = join(dir, name)
        if (statSync(full).isDirectory()) walk(full)
        else if (/\.(ts|vue|css)$/.test(name) && !name.endsWith('.test.ts')) files.push(full)
      }
    }
    walk(srcDir)
    const colorPattern = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/
    const offenders = files
      .filter((f) => relative(srcDir, f) !== join('core', 'theme.ts'))
      .filter((f) => colorPattern.test(readFileSync(f, 'utf8')))
      .map((f) => relative(srcDir, f))
    expect(offenders).toEqual([])
  })
})
