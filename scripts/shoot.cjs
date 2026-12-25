'use strict'
// Screenshot harness. Runs the real Electron app and captures:
//   - a fresh install (setup, then the empty app it leaves you with)
//   - the Settings data panel
//   - ten themes on the Day and Week views, using a neutral demo file so no
//     real person's data ends up in the shipped screenshots
//   - the import confirmation, when SHOOT_IMPORT points at a data file
// `npm run shoot` (Linux needs xvfb-run).
const { app, BrowserWindow } = require('electron')
const { createStore } = require('../electron/store.cjs')
const { registerIpc } = require('../electron/ipc.cjs')
const path = require('path')
const fs = require('fs')
const os = require('os')

app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')

const DATA = path.join(os.tmpdir(), 'qwerty-shots')
fs.rmSync(DATA, { recursive: true, force: true })
app.setPath('userData', DATA)
app.on('window-all-closed', () => {})

const OUT = process.env.SHOOT_DIR || path.join(__dirname, '..', 'shots')
const EXTRA = process.env.SHOOT_EXTRA_DIR || ''
fs.mkdirSync(OUT, { recursive: true })
if (EXTRA) fs.mkdirSync(EXTRA, { recursive: true })

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const DATA_FILE = path.join(DATA, 'qwerty-data.json')
const index = path.join(__dirname, '..', 'dist', 'index.html')
const THEMES = ['quiet', 'keycap', 'paper', 'terminal', 'brutal', 'dusk', 'blueprint', 'arcade', 'frost', 'newsprint']

const picks = { open: process.env.SHOOT_IMPORT || null, save: null }
const fakeDialog = {
  showOpenDialog: async () => (picks.open ? { canceled: false, filePaths: [picks.open] } : { canceled: true, filePaths: [] }),
  showSaveDialog: async () => (picks.save ? { canceled: false, filePath: picks.save } : { canceled: true })
}

function makeWindow(width, height) {
  return new BrowserWindow({
    width,
    height,
    show: true,
    frame: false,
    backgroundColor: '#FBFAF8',
    webPreferences: {
      preload: path.join(__dirname, '..', 'electron', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
}

async function shoot(win, name, dir) {
  const img = await win.capturePage()
  fs.writeFileSync(path.join(dir || OUT, name), img.toPNG())
  console.log('shot', name, JSON.stringify(img.getSize()))
}

async function openAt(width, height, hash) {
  const win = makeWindow(width, height)
  await win.loadFile(index, hash ? { hash } : undefined)
  await wait(1200)
  await win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`)
  await wait(320)
  return win
}

const press = (win, key) => win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)} }))`)

// A neutral demo week for the design shots: no subjects, no results, no
// projects, no name. Nothing here belongs to anyone.
function demoData(theme) {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const day = (offset) => {
    const d = new Date(now)
    d.setDate(d.getDate() + offset)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  const stamp = new Date().toISOString()
  const task = (partial) => ({
    id: 'demo-' + Math.random().toString(36).slice(2, 9),
    notes: '',
    time: null,
    duration: null,
    priority: 'medium',
    category: 'Personal',
    done: false,
    doneAt: null,
    recurrence: null,
    remind: null,
    seriesId: null,
    sample: false,
    createdAt: stamp,
    updatedAt: stamp,
    ...partial
  })
  return {
    version: 3,
    tasks: [
      task({ title: 'Morning plan', date: day(0), time: '08:00', category: 'Personal', priority: 'low', duration: 15, done: true, doneAt: stamp }),
      task({ title: 'Gym', date: day(0), time: '07:00', category: 'Health', duration: 60, recurrence: { freq: 'daily', interval: 1, weekday: null } }),
      task({ title: 'Revision block: two chapters', date: day(0), time: '09:30', category: 'Study', priority: 'high', duration: 90, notes: 'Phone in the drawer.' }),
      task({ title: 'Push the build', date: day(0), time: '17:00', category: 'Code', priority: 'high', duration: 45 }),
      task({ title: 'Call home', date: day(0), time: '21:00', category: 'Personal', priority: 'low' }),
      task({ title: 'Read 20 pages', date: day(0), time: null, category: 'Study', priority: 'low', done: true, doneAt: stamp }),
      task({ title: 'Timed mock test', date: day(1), time: '18:30', category: 'Study', duration: 90 }),
      task({ title: 'Submit assignment', date: day(2), time: '23:00', category: 'College', priority: 'high' }),
      task({ title: 'Weekly review', date: day(3), time: '19:00', category: 'Personal', duration: 30 }),
      task({ title: 'Deep work block', date: day(4), time: '10:00', category: 'Code', duration: 120 })
    ],
    profile: { name: '', level: 'college', schoolClass: '', board: '', degree: 'B.Sc', semester: 3, targetKind: 'cgpa', targetValue: 8, setupDone: true },
    curriculum: { 1: { subjects: [], sgpa: null }, 2: { subjects: [], sgpa: null }, 3: { subjects: [], sgpa: null }, 4: { subjects: [], sgpa: null }, 5: { subjects: [], sgpa: null }, 6: { subjects: [], sgpa: null }, 7: { subjects: [], sgpa: null }, 8: { subjects: [], sgpa: null } },
    targetExam: { type: 'semester', name: '', date: null, endDate: null },
    results: { semesters: [], subjects: [] },
    projects: [],
    sessions: [],
    routine: [],
    settings: { defaultRemind: 10, clock: '12', weekStart: 1, focusMinutes: 25, seenKeys: true, theme: theme || 'quiet' },
    fired: [],
    createdAt: stamp
  }
}

app.whenReady().then(async () => {
  registerIpc({ store: createStore(() => app.getPath('userData')), getWindow: () => BrowserWindow.getAllWindows()[0] || null, dialog: fakeDialog })

  /* ---- a fresh install: setup, then the empty app ---- */
  fs.rmSync(DATA_FILE, { force: true })
  const setup = makeWindow(1200, 900)
  await setup.loadFile(index)
  await wait(1500)
  await shoot(setup, 'setup-step1-1200.png')
  const run = (js) => setup.webContents.executeJavaScript(js).catch((e) => console.log('ERR', String(e).slice(0, 160)))
  const next = () => run(`(() => { const b = document.querySelector('.setup-foot .primary-btn'); if (b) b.click(); return true })()`)
  await run(`(() => { const b = [...document.querySelectorAll('.setup-opt')].find(x => /College/i.test(x.textContent)); if (b) b.click(); return true })()`)
  await next()
  await wait(450)
  await shoot(setup, 'setup-step2-1200.png')
  await run(`(() => {
    const input = document.querySelector('.setup-fields input')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, 'B.Sc')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    const chip = [...document.querySelectorAll('.chip-row .pick')].find(x => x.textContent.trim() === '3')
    if (chip) chip.click()
    return true
  })()`)
  await next()
  await wait(400)
  await shoot(setup, 'setup-step3-exam-1200.png')
  await next()
  await wait(400)
  await shoot(setup, 'setup-step4-subjects-1200.png')
  await next()
  await wait(400)
  await run(`(() => {
    const input = document.querySelector('.setup-target input')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, '8')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await shoot(setup, 'setup-step5-target-1200.png')
  await next()
  await wait(400)
  await shoot(setup, 'setup-step6-results-1200.png')
  await next()
  await wait(1000)
  await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`)
  await wait(400)
  await shoot(setup, 'empty-day-1200.png')
  await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }))`)
  await wait(700)
  await shoot(setup, 'empty-study-1200.png')
  await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))`)
  await wait(300)
  await run(`(() => { const b = document.querySelector('button[aria-label="Settings"]'); if (b) b.click(); return Boolean(b) })()`)
  await wait(500)
  await shoot(setup, 'settings-1200.png')
  await run(`(() => { const p = document.querySelector('.popover'); if (p) p.scrollTop = p.scrollHeight; return true })()`)
  await wait(400)
  await shoot(setup, 'settings-data-1200.png')
  await run(`(() => { const b = document.querySelector('.popover-head button'); if (b) b.click(); return true })()`)
  await wait(300)

  /* ---- import: confirmation, then the app after it ---- */
  if (picks.open) {
    await run(`(() => { const b = document.querySelector('button[aria-label="Settings"]'); if (b) b.click(); return Boolean(b) })()`)
    await wait(400)
    await run(`(() => {
      const re = /^\\s*Import/i
      const b = [...document.querySelectorAll('.popover button')].find(x => re.test(x.textContent))
      if (b) b.click()
      return Boolean(b)
    })()`)
    await wait(800)
    await shoot(setup, 'import-confirm-1200.png', EXTRA || OUT)
    await run(`(() => { const b = [...document.querySelectorAll('.imp-actions .primary-btn')].find(x => /Replace/.test(x.textContent)); if (b) b.click(); return Boolean(b) })()`)
    await wait(900)
    await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }))`)
    await wait(800)
    await shoot(setup, 'imported-study-1200.png', EXTRA || OUT)
    await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))`)
    await wait(600)
    await shoot(setup, 'imported-day-1200.png', EXTRA || OUT)
  }
  setup.destroy()
  await wait(200)

  /* ---- ten themes, on a neutral demo file ---- */
  for (const theme of THEMES) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(demoData(theme), null, 2))
    const win = await openAt(1200, 840, '#/day')
    await shoot(win, `theme-${theme}-day-1200.png`)
    await press(win, '2')
    await wait(450)
    await shoot(win, `theme-${theme}-week-1200.png`)
    win.destroy()
    await wait(150)
  }

  for (const theme of ['quiet', 'brutal', 'paper']) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(demoData(theme), null, 2))
    const win = await openAt(900, 840, '#/day')
    await shoot(win, `theme-${theme}-day-900.png`)
    win.destroy()
    await wait(150)
  }

  /* ---- gallery ---- */
  fs.writeFileSync(DATA_FILE, JSON.stringify(demoData('quiet'), null, 2))
  const gal = await openAt(1200, 900, '#/day')
  await gal.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'G', shiftKey: true }))`)
  await wait(700)
  await shoot(gal, 'gallery-1200.png')
  gal.destroy()

  app.quit()
})
