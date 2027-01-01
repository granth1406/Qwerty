// Thin bridge: Electron IPC in the app, localStorage when the renderer is
// opened in a plain browser (useful for `npm run dev`).
const bridge = typeof window !== 'undefined' ? window.qwerty : null
const LS_KEY = 'qwerty:data:v1'
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '3.0.0'

export const hasBridge = Boolean(bridge)

export async function loadData() {
  if (bridge) return bridge.load()
  try {
    const raw = window.localStorage.getItem(LS_KEY)
    return { ok: true, data: raw ? JSON.parse(raw) : null, path: 'localStorage' }
  } catch (err) {
    return { ok: false, error: String(err), data: null, path: 'localStorage' }
  }
}

export async function saveData(data) {
  if (bridge) return bridge.save(data)
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(data))
    return { ok: true, path: 'localStorage' }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function notify(payload) {
  if (bridge) return bridge.notify(payload)
  try {
    if (typeof Notification === 'undefined') return { shown: false, supported: false }
    if (Notification.permission === 'granted') {
      new Notification(payload.title, { body: payload.body })
      return { shown: true, supported: true }
    }
    return { shown: false, supported: true, reason: 'permission' }
  } catch (err) {
    return { shown: false, error: String(err) }
  }
}

export async function appInfo() {
  if (bridge) return bridge.info()
  return { version: APP_VERSION, dataPath: 'browser localStorage', platform: 'web', notifications: false, ocr: false }
}

// Scanning a scorecard needs the desktop app: the OCR engine and its model are
// part of the packaged build, not the browser fallback.
export const canScan = Boolean(bridge && bridge.ocr)

export async function pickScanImage() {
  if (!canScan) return { ok: false, error: 'Scanning needs the desktop app' }
  return bridge.ocr.pick()
}

// bytes: Uint8Array of a PNG the renderer has already straightened and scaled.
export async function recognizeImage(bytes) {
  if (!canScan) return { ok: false, error: 'Scanning needs the desktop app' }
  return bridge.ocr.recognize(bytes)
}

export function onScanProgress(cb) {
  if (!canScan || !bridge.ocr.onProgress) return () => {}
  return bridge.ocr.onProgress(cb)
}

export async function revealData() {
  if (bridge) return bridge.revealData()
  return { ok: false }
}

// Write the whole data file somewhere the person chooses.
export async function exportData(data) {
  if (bridge && bridge.exportData) return bridge.exportData(data)
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `qwerty-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    return { ok: true, path: a.download, browser: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// Read a data file back. Returns { ok, data, path } or { ok:true, canceled:true }.
export async function importData() {
  if (bridge && bridge.importData) return bridge.importData()
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.onchange = () => {
      const file = input.files && input.files[0]
      if (!file) return resolve({ ok: true, canceled: true })
      const reader = new FileReader()
      reader.onload = () => {
        try {
          resolve({ ok: true, data: JSON.parse(String(reader.result)), path: file.name })
        } catch (_) {
          resolve({ ok: false, error: 'That file is not valid JSON', path: file.name })
        }
      }
      reader.onerror = () => resolve({ ok: false, error: 'Could not read that file', path: file.name })
      reader.readAsText(file)
    }
    input.click()
  })
}

export const win = {
  minimize: () => (bridge ? bridge.win.minimize() : null),
  toggleMax: () => (bridge ? bridge.win.toggleMax() : null),
  close: () => (bridge ? bridge.win.close() : null),
  isMaximized: () => (bridge && bridge.win.isMaximized ? bridge.win.isMaximized() : null),
  onMaximized: (cb) => (bridge ? bridge.onMaximized(cb) : () => {})
}
