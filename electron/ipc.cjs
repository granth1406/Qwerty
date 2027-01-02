'use strict'
// All IPC in one place so the app and the test harnesses behave identically.
const { app, ipcMain, Notification, shell, dialog } = require('electron')
const fs = require('fs')
const path = require('path')

const MAX_BYTES = 8 * 1024 * 1024

// `dialog` is injectable so the end-to-end harness can answer a file picker
// without a human in front of it. The app itself always passes the real one.
// `ocr` is optional: the tests that do not scan anything leave it out.
function registerIpc({ store, getWindow, dialog: dialogOverride, ocr, widget }) {
  const dlg = dialogOverride || dialog
  const parent = () => getWindow() || null

  if (ocr) {
    ipcMain.handle('ocr:pick', () => ocr.pickImage(dlg, parent()))

    ipcMain.handle('ocr:recognize', async (event, bytes) => {
      const sender = event && event.sender && !event.sender.isDestroyed() ? event.sender : null
      return ocr.recognize(bytes, (progress) => {
        if (sender) sender.send('ocr:progress', progress)
      })
    })
  }

  // The floating focus widget. The main window pushes the session's state; the
  // widget sends its two buttons back. Both are one-way: nothing waits on a
  // reply, so a closed or minimised window cannot stall the other one.
  if (widget) {
    ipcMain.on('widget:state', (_event, state) => widget.setState(state))
    ipcMain.on('widget:action', (_event, action) => widget.relay(action))
    ipcMain.on('widget:pos-set', (_event, pos) => widget.setSavedPos(pos))
  }

  ipcMain.handle('data:load', () => store.load())

  ipcMain.handle('data:save', (_event, payload) => store.save(payload))

  // Export the whole data file wherever the person points the save dialog.
  ipcMain.handle('data:export', async (_event, payload) => {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, error: 'Nothing to export' }
    }
    const json = JSON.stringify(payload, null, 2)
    const bytes = Buffer.byteLength(json, 'utf8')
    if (bytes > MAX_BYTES) return { ok: false, error: 'Refusing to export: data larger than 8 MB' }
    const stamp = new Date().toISOString().slice(0, 10)
    let defaultPath = `qwerty-${stamp}.json`
    try {
      defaultPath = path.join(app.getPath('documents'), `qwerty-${stamp}.json`)
    } catch (_) {}
    let res
    try {
      const opts = { title: 'Export Qwerty data', defaultPath, filters: [{ name: 'JSON', extensions: ['json'] }] }
      res = parent() ? await dlg.showSaveDialog(parent(), opts) : await dlg.showSaveDialog(opts)
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) }
    }
    if (!res || res.canceled || !res.filePath) return { ok: true, canceled: true }
    try {
      fs.writeFileSync(res.filePath, json, 'utf8')
      return { ok: true, path: res.filePath, bytes }
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) }
    }
  })

  // Read a data file the person picks. Parsing happens here so a broken file
  // is reported before anything in the app is touched.
  ipcMain.handle('data:import', async () => {
    let res
    try {
      const opts = { title: 'Import Qwerty data', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] }
      res = parent() ? await dlg.showOpenDialog(parent(), opts) : await dlg.showOpenDialog(opts)
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) }
    }
    if (!res || res.canceled || !Array.isArray(res.filePaths) || !res.filePaths.length) {
      return { ok: true, canceled: true }
    }
    const file = res.filePaths[0]
    let raw
    try {
      const stat = fs.statSync(file)
      if (stat.size > MAX_BYTES) return { ok: false, error: 'That file is larger than 8 MB', path: file }
      raw = fs.readFileSync(file, 'utf8')
    } catch (err) {
      return { ok: false, error: `Could not read that file: ${err && err.message ? err.message : err}`, path: file }
    }
    let data
    try {
      data = JSON.parse(raw)
    } catch (_) {
      return { ok: false, error: 'That file is not valid JSON', path: file }
    }
    return { ok: true, data, path: file }
  })

  ipcMain.handle('data:reveal', () => {
    try {
      const p = store.path()
      shell.showItemInFolder(p)
      return { ok: true, path: p }
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) }
    }
  })

  ipcMain.handle('app:info', () => ({
    version: app.isPackaged ? app.getVersion() : require('../package.json').version,
    dataPath: store.path(),
    platform: process.platform,
    electron: process.versions.electron,
    notifications: Notification.isSupported(),
    ocr: Boolean(ocr && ocr.hasModel())
  }))

  ipcMain.handle('win:minimize', () => {
    const win = getWindow()
    if (win) win.minimize()
    return true
  })

  ipcMain.handle('win:maximize', () => {
    const win = getWindow()
    if (!win) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    // Maximising is asynchronous on Windows, so the renderer learns the real
    // state from the win:maximized event rather than from this return value.
    return true
  })

  ipcMain.handle('win:is-maximized', () => {
    const win = getWindow()
    return Boolean(win && win.isMaximized())
  })

  ipcMain.handle('win:bg', (_event, color) => {
    const win = getWindow()
    if (!win || typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) return false
    try {
      win.setBackgroundColor(color)
      return true
    } catch (_err) {
      return false
    }
  })

  ipcMain.handle('win:close', () => {
    const win = getWindow()
    if (win) win.close()
    return true
  })

  ipcMain.handle('notify', (_event, payload) => {
    const title = String((payload && payload.title) || 'Qwerty').slice(0, 120)
    const body = String((payload && payload.body) || '').slice(0, 300)
    if (!Notification.isSupported()) return { shown: false, supported: false }
    try {
      const n = new Notification({ title, body, silent: false, urgency: 'normal' })
      n.on('click', () => {
        const win = getWindow()
        if (!win) return
        if (win.isMinimized()) win.restore()
        win.show()
        win.focus()
      })
      n.show()
      return { shown: true, supported: true, title, body }
    } catch (err) {
      return { shown: false, supported: true, error: String(err && err.message ? err.message : err) }
    }
  })
}

module.exports = { registerIpc }
