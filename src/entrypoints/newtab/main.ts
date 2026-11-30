import { activeTemplateHtml, activeTemplateId } from '@/lib/storage'

let activeIframe: HTMLIFrameElement | null = null
let currentTemplateId = ''
let fallbackTimer: ReturnType<typeof setTimeout> | null = null

function revealIframe(target: HTMLIFrameElement) {
  if (fallbackTimer) {
    clearTimeout(fallbackTimer)
    fallbackTimer = null
  }

  // Fade out ambient loader elements cleanly
  const bar = document.getElementById('loader-bar')
  const ambient = document.getElementById('loader-ambient')
  if (bar) bar.style.opacity = '0'
  if (ambient) ambient.style.opacity = '0'
  setTimeout(() => {
    bar?.remove()
    ambient?.remove()
  }, 400)

  if (activeIframe === target) {
    target.style.opacity = '1'
    target.style.transform = 'scale(1)'
  }
}

function render(html: string | null, templateId: string) {
  const root = document.getElementById('root') ?? document.body
  currentTemplateId = templateId

  if (fallbackTimer) {
    clearTimeout(fallbackTimer)
    fallbackTimer = null
  }

  if (!html) {
    document.getElementById('loader-bar')?.remove()
    document.getElementById('loader-ambient')?.remove()
    root.innerHTML = `
      <div style="min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #111; color: #555; font-family: system-ui, sans-serif; text-align: center; gap: 0.75rem;">
        <span style="font-size: 1.2rem; color: #777;">WYNTab</span>
        <span style="font-size: 0.85rem;">Click the extension icon to pick a builtin.</span>
      </div>
    `
    activeIframe = null
    return
  }

  const iframe = document.createElement('iframe')
  iframe.src = browser.runtime.getURL('/sandbox.html')
  iframe.style.width = '100vw'
  iframe.style.height = '100vh'
  iframe.style.border = 'none'
  iframe.style.display = 'block'
  iframe.style.backgroundColor = 'transparent'
  iframe.style.opacity = '0'
  iframe.style.transform = 'scale(0.996)'
  iframe.style.transition = 'opacity 120ms cubic-bezier(0.16, 1, 0.3, 1), transform 120ms cubic-bezier(0.16, 1, 0.3, 1)'
  iframe.style.willChange = 'opacity, transform'
  iframe.title = 'New tab'
  iframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-modals allow-top-navigation-by-user-activation')

  iframe.onload = () => {
    iframe.contentWindow?.postMessage({ type: 'RUN', html }, '*')
  }

  // Graceful fallback: reveal after 250ms if scriptless or slow CDN
  fallbackTimer = setTimeout(() => revealIframe(iframe), 250)

  activeIframe = iframe
  root.replaceChildren(iframe)
}

// Smooth reveal once sandboxed template finishes mounting
window.addEventListener('message', (e) => {
  if (e.source === activeIframe?.contentWindow && e.data?.type === 'PREVIEW_LOADED' && activeIframe) {
    revealIframe(activeIframe)
  }
})

// Storage bridge for wyntab.get / wyntab.set / wyntab.remove
window.addEventListener('message', async (e) => {
  if (!activeIframe || e.source !== activeIframe.contentWindow || !e.data?.wyntab) return
  const { id, op, key, value } = e.data
  const k = `tpl:${currentTemplateId}:${key}`
  let result: any
  try {
    if (op === 'set') {
      await browser.storage.local.set({ [k]: value })
    } else if (op === 'remove') {
      await browser.storage.local.remove(k)
    } else {
      const stored = await browser.storage.local.get(k)
      result = stored[k]
    }
  } catch (err: any) {
    result = { error: err?.message || String(err) }
  }
  activeIframe.contentWindow?.postMessage({ id, result }, '*')
})

interface SyncState {
  seq: number
  timer: ReturnType<typeof setTimeout> | null
  hasRendered: boolean
  lastHtml: string | null
  lastId: string
}

const syncState: SyncState = {
  seq: 0,
  timer: null,
  hasRendered: false,
  lastHtml: null,
  lastId: '',
}

async function syncFromStorage() {
  const seq = ++syncState.seq
  try {
    const [storedHtml, storedId] = await Promise.all([
      activeTemplateHtml.getValue(),
      activeTemplateId.getValue(),
    ])
    if (seq !== syncState.seq) return

    const nextHtml = storedHtml || null
    const nextId = storedId || ''
    if (
      syncState.hasRendered &&
      nextHtml === syncState.lastHtml &&
      nextId === syncState.lastId
    ) {
      return
    }

    syncState.hasRendered = true
    syncState.lastHtml = nextHtml
    syncState.lastId = nextId
    render(nextHtml, nextId)
  } catch {
    if (seq !== syncState.seq || syncState.hasRendered) return
    syncState.hasRendered = true
    syncState.lastHtml = null
    syncState.lastId = ''
    render(null, '')
  }
}

function scheduleSync() {
  if (syncState.timer !== null) return
  syncState.timer = setTimeout(() => {
    syncState.timer = null
    void syncFromStorage()
  }, 0)
}

export async function initNewTab(): Promise<() => void> {
  syncState.seq = 0
  if (syncState.timer !== null) {
    clearTimeout(syncState.timer)
    syncState.timer = null
  }
  syncState.hasRendered = false
  syncState.lastHtml = null
  syncState.lastId = ''

  // React dynamically if active template changes in dashboard
  const unwatchHtml = activeTemplateHtml.watch(() => {
    scheduleSync()
  })
  const unwatchId = activeTemplateId.watch(() => {
    scheduleSync()
  })

  await syncFromStorage()

  return () => {
    unwatchHtml()
    unwatchId()
    if (syncState.timer !== null) {
      clearTimeout(syncState.timer)
      syncState.timer = null
    }
  }
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  void initNewTab()
}
