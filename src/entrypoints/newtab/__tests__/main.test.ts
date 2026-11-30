import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

type WatchCb = (val: string) => void

const mockState = {
  html: '<h1>Initial</h1>',
  id: 'tpl-1',
  htmlWatchers: new Set<WatchCb>(),
  idWatchers: new Set<WatchCb>(),
  getHtmlImpl: async () => mockState.html,
  getIdImpl: async () => mockState.id,
}

vi.mock('@/lib/storage', () => ({
  activeTemplateHtml: {
    getValue: () => mockState.getHtmlImpl(),
    watch: (cb: WatchCb) => {
      mockState.htmlWatchers.add(cb)
      return () => mockState.htmlWatchers.delete(cb)
    },
  },
  activeTemplateId: {
    getValue: () => mockState.getIdImpl(),
    watch: (cb: WatchCb) => {
      mockState.idWatchers.add(cb)
      return () => mockState.idWatchers.delete(cb)
    },
  },
}))

import { initNewTab } from '../main'

describe('newtab live sync', () => {
  let cleanup: (() => void) | null = null

  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = '<div id="root"></div>'
    mockState.html = '<h1>Initial</h1>'
    mockState.id = 'tpl-1'
    mockState.htmlWatchers.clear()
    mockState.idWatchers.clear()
    mockState.getHtmlImpl = async () => mockState.html
    mockState.getIdImpl = async () => mockState.id

    vi.stubGlobal('browser', {
      runtime: {
        getURL: (path: string) => `chrome-extension://test${path}`,
      },
      storage: {
        local: {
          get: vi.fn(),
          set: vi.fn(),
          remove: vi.fn(),
        },
      },
    })
  })

  afterEach(() => {
    cleanup?.()
    cleanup = null
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('renders initial active template once', async () => {
    const createElSpy = vi.spyOn(document, 'createElement')
    cleanup = await initNewTab()

    const iframes = document.querySelectorAll('iframe')
    expect(iframes).toHaveLength(1)
    expect(iframes[0]?.src).toBe('chrome-extension://test/sandbox.html')
    expect(createElSpy.mock.calls.filter(([tag]) => tag === 'iframe')).toHaveLength(1)
  })

  it('coalesces simultaneous html and id watcher updates into a single iframe render', async () => {
    cleanup = await initNewTab()
    const createElSpy = vi.spyOn(document, 'createElement')
    createElSpy.mockClear()

    mockState.html = '<h1>Second</h1>'
    mockState.id = 'tpl-2'
    mockState.idWatchers.forEach((cb) => cb(mockState.id))
    mockState.htmlWatchers.forEach((cb) => cb(mockState.html))

    await vi.runAllTimersAsync()

    const iframeCreations = createElSpy.mock.calls.filter(([tag]) => tag === 'iframe')
    expect(iframeCreations).toHaveLength(1)
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
  })

  it('skips re-render when watcher fires with identical html and id', async () => {
    cleanup = await initNewTab()
    const initialIframe = document.querySelector('iframe')
    const createElSpy = vi.spyOn(document, 'createElement')
    createElSpy.mockClear()

    mockState.htmlWatchers.forEach((cb) => cb(mockState.html))
    await vi.runAllTimersAsync()

    expect(createElSpy.mock.calls.filter(([tag]) => tag === 'iframe')).toHaveLength(0)
    expect(document.querySelector('iframe')).toBe(initialIframe)
  })

  it('discards stale out-of-order async storage reads', async () => {
    let resolveSlowHtml!: (v: string) => void
    mockState.getHtmlImpl = () =>
      new Promise<string>((resolve) => {
        resolveSlowHtml = resolve
      })

    const initPromise = initNewTab()

    // Trigger a newer sync before initial slow read resolves
    mockState.html = '<h1>Newest</h1>'
    mockState.id = 'tpl-newest'
    mockState.getHtmlImpl = async () => mockState.html
    mockState.htmlWatchers.forEach((cb) => cb(mockState.html))
    await vi.runAllTimersAsync()

    const newestIframe = document.querySelector('iframe')
    expect(newestIframe).not.toBeNull()

    // Resolve the older read; it must not replace newestIframe
    resolveSlowHtml('<h1>Stale</h1>')
    cleanup = await initPromise

    expect(document.querySelector('iframe')).toBe(newestIframe)
  })

  it('renders fallback empty state once when active template is cleared', async () => {
    cleanup = await initNewTab()

    mockState.html = ''
    mockState.id = ''
    mockState.idWatchers.forEach((cb) => cb(''))
    mockState.htmlWatchers.forEach((cb) => cb(''))
    await vi.runAllTimersAsync()

    expect(document.querySelectorAll('iframe')).toHaveLength(0)
    expect(document.getElementById('root')?.textContent).toContain('WYNTab')
  })

  it('re-renders once when only activeTemplateHtml changes (editor live save)', async () => {
    cleanup = await initNewTab()
    const initialIframe = document.querySelector('iframe')
    const createElSpy = vi.spyOn(document, 'createElement')
    createElSpy.mockClear()

    mockState.html = '<h1>Edited</h1>'
    mockState.htmlWatchers.forEach((cb) => cb(mockState.html))
    await vi.runAllTimersAsync()

    expect(createElSpy.mock.calls.filter(([tag]) => tag === 'iframe')).toHaveLength(1)
    expect(document.querySelector('iframe')).not.toBe(initialIframe)
  })
})
