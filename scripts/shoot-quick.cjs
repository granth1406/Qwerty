'use strict'
// Fast iteration harness: gallery plus a few themes only. SHOOT_DIR + THEMES env.
const { app, BrowserWindow } = require('electron')
const { createStore } = require('../electron/store.cjs')
const { registerIpc } = require('../electron/ipc.cjs')
const path = require('path'); const fs = require('fs'); const os = require('os')
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-gpu')
const DATA = path.join(os.tmpdir(), 'qwerty-shots'); fs.rmSync(DATA, { recursive: true, force: true })
app.setPath('userData', DATA); app.on('window-all-closed', () => {})
const OUT = process.env.SHOOT_DIR || path.join(__dirname, '..', 'shots'); fs.mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const DATA_FILE = path.join(DATA, 'qwerty-data.json')
const index = path.join(__dirname, '..', 'dist', 'index.html')
const THEMES = (process.env.THEMES || 'quiet,brutal,paper,terminal').split(',')
const mk = (w, h) => new BrowserWindow({ width: w, height: h, show: true, frame: false, backgroundColor: '#FBFAF8', webPreferences: { preload: path.join(__dirname, '..', 'electron', 'preload.cjs'), contextIsolation: true, sandbox: false } })
const shot = async (win, name) => { fs.writeFileSync(path.join(OUT, name), (await win.capturePage()).toPNG()); console.log('shot', name) }
app.whenReady().then(async () => {
  registerIpc({ store: createStore(() => app.getPath('userData')), getWindow: () => BrowserWindow.getAllWindows()[0] || null })
  const first = mk(1200, 900); await first.loadFile(index); await wait(1400)
  await shot(first, 'setup-required-first-run.png')
  const base = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); base.profile.setupDone = true; base.settings.seenKeys = true
  await first.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'G',shiftKey:true}))`)
  await wait(600); await shot(first, 'gallery-1200.png'); first.destroy(); await wait(150)
  for (const t of THEMES) {
    const d = JSON.parse(JSON.stringify(base)); d.settings.theme = t; fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2))
    const w = mk(1200, 840); await w.loadFile(index, { hash: '#/day' }); await wait(1100)
    await shot(w, `theme-${t}-day-1200.png`)
    await w.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'2'}))`); await wait(400)
    await w.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))`); await wait(450)
    await shot(w, `theme-${t}-week-1200.png`); w.destroy(); await wait(120)
  }
  app.exit(0)
})
