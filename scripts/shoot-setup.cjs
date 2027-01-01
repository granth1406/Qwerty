'use strict'
// Screenshots of the three first-run steps at 1200 wide.
// Usage: npm run build && electron scripts/shoot-setup.cjs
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
  const run = (js) => w.webContents.executeJavaScript(js).catch((e) => console.log('ERR', String(e).slice(0, 120)))
  const next = () => run(`(() => { const b = document.querySelector('.setup-foot .primary-btn'); if (b) b.click(); return true })()`)
  const pick = (txt) => run(`(() => { const b = [...document.querySelectorAll('.pick')].find((x) => x.textContent.trim() === '${txt}'); if (b) b.click(); return true })()`)
  const type = (sel, val) => run(`(() => {
    const el = document.querySelector('${sel}')
    if (!el) return false
    const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(val)})
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)

  await shot(w, 'setup-1-course-1200.png')
  await pick('B.E. CSE'); await pick('5'); await wait(300)
  await shot(w, 'setup-1-course-picked-1200.png')
  await next(); await wait(400)
  await pick('9.0'); await wait(300)
  await shot(w, 'setup-2-target-1200.png')
  await next(); await wait(400)
  await type('.setup-bulk', 'DBMS 4\nOperating Systems 3\nComputer Networks 3\nEngineering Maths 4'); await wait(350)
  await shot(w, 'setup-3-subjects-1200.png')
  await next(); await wait(800)
  await shot(w, 'setup-4-dashboard-1200.png')
  app.exit(0)
})
