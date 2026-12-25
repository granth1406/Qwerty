'use strict'
const { app, BrowserWindow } = require('electron')
const { createStore } = require('../electron/store.cjs')
const { registerIpc } = require('../electron/ipc.cjs')
const path = require('path'); const fs = require('fs'); const os = require('os')
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-gpu')
const DATA = path.join(os.tmpdir(), 'qwerty-setup-shots'); fs.rmSync(DATA, { recursive: true, force: true })
app.setPath('userData', DATA); app.on('window-all-closed', () => {})
const OUT = process.env.SHOOT_DIR || path.join(__dirname, '..', 'shots')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = async (w, n) => { fs.writeFileSync(path.join(OUT, n), (await w.capturePage()).toPNG()); console.log('shot', n) }
app.whenReady().then(async () => {
  registerIpc({ store: createStore(() => app.getPath('userData')), getWindow: () => BrowserWindow.getAllWindows()[0] || null })
  const w = new BrowserWindow({ width: 1200, height: 900, show: true, frame: false, backgroundColor: '#FBFAF8', webPreferences: { preload: path.join(__dirname, '..', 'electron', 'preload.cjs'), contextIsolation: true, sandbox: false } })
  await w.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  await wait(1500)
  await shot(w, 'setup-step1-1200.png')
  const run = (js) => w.webContents.executeJavaScript(js).catch((e) => console.log('ERR', String(e).slice(0, 120)))
  const next = () => run(`(() => { const b = [...document.querySelectorAll('.setup-foot .primary-btn')][0]; if (b) b.click(); return true })()`)
  await run(`(() => { const b = [...document.querySelectorAll('.setup-opt')].find(x => /College/i.test(x.textContent)); if (b) b.click(); return true })()`)
  await next(); await wait(450)
  await shot(w, 'setup-step2-1200.png')
  await run(`(() => {
    const input = document.querySelector('.setup-fields input')
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, 'B.E. CSE')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await next(); await wait(400)
  await shot(w, 'setup-step3-exam-1200.png')
  await next(); await wait(400)
  await shot(w, 'setup-step4-subjects-1200.png')
  app.exit(0)
})
