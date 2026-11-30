import { describe, it, expect } from 'vitest'
import { filenameToName, getBuiltinTemplates } from '../templates'

describe('templates', () => {
  it('converts filenames into title-cased names', () => {
    expect(filenameToName('minimal.html')).toBe('Minimal')
    expect(filenameToName('terminal-mode.html')).toBe('Terminal Mode')
    expect(filenameToName('dark_glass_clock.html')).toBe('Dark Glass Clock')
  })

  it('loads builtin templates with correct schema', () => {
    const templates = getBuiltinTemplates()
    expect(templates.length).toBeGreaterThan(0)
    for (const t of templates) {
      expect(t.id).toMatch(/^builtin-/)
      expect(t.name).toBeTruthy()
      expect(t.html).toBeTruthy()
      expect(t.isBuiltin).toBe(true)
      expect(t.html).not.toContain('cdn.tailwindcss.com')
      expect(t.html).not.toContain('esm.sh')
      expect(t.html).not.toMatch(/transition:\s*all\b/i)
      expect(t.html).not.toMatch(/font-size:\s*(?:[0-9]|1[01])px\b/i)
      expect(t.html).toContain(':focus-visible')
      expect(t.html).toContain('overflow-x: clip')
    }
  })
})
