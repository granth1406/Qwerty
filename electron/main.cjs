'use strict'
const { app, BrowserWindow, Menu } = require('electron')
const path = require('path')
const { createStore } = require('./store.cjs')
const { registerIpc } = require('./ipc.cjs')
const { createOcr } = require('./ocr.cjs')
const { createWidget } = require('./widget.cjs')

const store = createStore(() => app.getPath('userData'))
const ocr = createOcr({ app })
let win = null
const widget = createWidget({ getMainWindow: () => win })

app.setName('Qwerty')
if (process.platform === 'win32') app.setAppUserModelId('com.granth.qwerty')

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
}

/* The window and taskbar icon. In a packaged build electron-builder copies the
   ico into resources; in dev it is read straight from build/. */
function appIcon() {
  const packed = path.join(process.resourcesPath || '', 'icon.ico')
  if (app.isPackaged && require('fs').existsSync(packed)) return packed
  return path.join(__dirname, '..', 'build', 'icon.ico')
}

function createWindow() {
  win = new BrowserWindow({
    width: 1220,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    show: false,
    frame: false,
    backgroundColor: '#08080A',
    icon: appIcon(),
    title: 'Qwerty',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      webviewTag: false,
      // A minimised window must keep its session clock honest, and the widget
      // hands control back here the moment a button is pressed.
      backgroundThrottling: false,
      // Pinch and Ctrl+wheel zoom are the usual reason a desktop window ends
      // up rendering at a fractional scale, which is what looks soft.
      zoomFactor: 1
    }
  })

  const indexFile = path.join(__dirname, '..', 'dist', 'index.html')
  win.loadFile(indexFile)

  // The UI is drawn for 100% and scaled by Windows: keep the web contents at
  // 1:1 and refuse the zoom shortcuts, so text can never land between pixels.
  win.webContents.setVisualZoomLevelLimits(1, 1)
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(1))
  win.webContents.on('before-input-event', (event, input) => {
    if (!input.control || input.type !== 'keyDown') return
    if (['+', '=', '-', '_', '0'].includes(input.key)) event.preventDefault()
  })

  win.once('ready-to-show', () => {
    win.show()
    sendMax()
  })

  const sendMax = () => {
    if (win && !win.isDestroyed()) win.webContents.send('win:maximized', win.isMaximized())
  }
  win.on('maximize', sendMax)
  win.on('unmaximize', sendMax)

  // The focus widget lives only while the person is working somewhere else.
  const syncWidget = () => widget.evaluate()
  win.on('blur', syncWidget)
  win.on('focus', syncWidget)
  win.on('minimize', syncWidget)
  win.on('restore', syncWidget)
  win.on('hide', syncWidget)
  win.on('show', syncWidget)

  // Local app: nothing should ever navigate away or open a window.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault()
  })

  win.on('closed', () => {
    win = null
    widget.destroy()
  })
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  app.quit()
})

/* ---------------- IPC ---------------- */

registerIpc({ store, getWindow: () => win, ocr, widget })

app.on('will-quit', () => {
  // The OCR worker is a thread with a 15 MB model loaded; close it on the way out.
  ocr.stop()
  widget.destroy()
})
