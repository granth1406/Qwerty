'use strict'
const { app, BrowserWindow, Menu } = require('electron')
const path = require('path')
const { createStore } = require('./store.cjs')
const { registerIpc } = require('./ipc.cjs')
const { createOcr } = require('./ocr.cjs')

const store = createStore(() => app.getPath('userData'))
const ocr = createOcr({ app })
let win = null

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

function createWindow() {
  win = new BrowserWindow({
    width: 1220,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    show: false,
    frame: false,
    backgroundColor: '#0a0b0d',
    title: 'Qwerty',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      webviewTag: false
    }
  })

  const indexFile = path.join(__dirname, '..', 'dist', 'index.html')
  win.loadFile(indexFile)

  win.once('ready-to-show', () => {
    win.show()
    sendMax()
  })

  const sendMax = () => {
    if (win && !win.isDestroyed()) win.webContents.send('win:maximized', win.isMaximized())
  }
  win.on('maximize', sendMax)
  win.on('unmaximize', sendMax)

  // Local app: nothing should ever navigate away or open a window.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault()
  })

  win.on('closed', () => {
    win = null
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

registerIpc({ store, getWindow: () => win, ocr })

app.on('will-quit', () => {
  // The OCR worker is a thread with a 15 MB model loaded; close it on the way out.
  ocr.stop()
})
