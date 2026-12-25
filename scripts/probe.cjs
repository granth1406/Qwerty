'use strict'
const { app, BrowserWindow } = require('electron')
const { createStore } = require('../electron/store.cjs')
const { registerIpc } = require('../electron/ipc.cjs')
const path = require('path'); const fs = require('fs'); const os = require('os')
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-gpu')
const DATA = path.join(os.tmpdir(), 'qwerty-probe'); fs.rmSync(DATA, {recursive:true,force:true})
app.setPath('userData', DATA); app.on('window-all-closed', () => {})
const wait = (ms) => new Promise(r => setTimeout(r, ms))
app.whenReady().then(async () => {
  registerIpc({ store: createStore(() => app.getPath('userData')), getWindow: () => BrowserWindow.getAllWindows()[0] || null })
  const win = new BrowserWindow({ width: 1200, height: 900, show: true, frame: false, webPreferences: { preload: path.join(__dirname,'..','electron','preload.cjs'), contextIsolation: true, sandbox: false } })
  await win.loadFile(path.join(__dirname,'..','dist','index.html'))
  await wait(1500)
  await win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'G',shiftKey:true}))`)
  await wait(600)
  const out = await win.webContents.executeJavaScript(`(() => {
    const card = document.querySelector('.gcard')
    const tp = card.querySelector('.tprev')
    const row = card.querySelector('.tprev-row')
    const cs = (el) => { const s = getComputedStyle(el); return { w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, display: s.display, alignItems: s.alignItems, width: s.width, alignSelf: s.alignSelf } }
    const kbd = document.querySelector('.primary-btn kbd')
    const ks = kbd ? getComputedStyle(kbd) : null
    return { card: cs(card), tprev: cs(tp), row: cs(row), rowStyle: { width: getComputedStyle(row).width, alignSelf: getComputedStyle(row).alignSelf }, kbd: ks ? { bg: ks.backgroundColor, border: ks.borderColor, color: ks.color } : null }
  })()`)
  console.log(JSON.stringify(out, null, 1))
  app.exit(0)
})
