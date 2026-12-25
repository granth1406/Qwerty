'use strict'
// End-to-end check for the scorecard scan: boots the real app, opens the scan
// dialog from the Study view, hands the file picker the reference card photo,
// lets the real OCR engine read it in the main process, checks what lands on the
// review screen, presses Save, and confirms the subjects reached the data file.
//
// Run with: npm run build && electron scripts/e2e-scan.cjs
const { app, BrowserWindow } = require('electron')
const { createStore } = require('../electron/store.cjs')
const { registerIpc } = require('../electron/ipc.cjs')
const { createOcr } = require('../electron/ocr.cjs')
const path = require('path')
const fs = require('fs')
const os = require('os')

app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-dev-shm-usage')

const DATA = path.join(os.tmpdir(), 'qwerty-e2e-scan')
fs.rmSync(DATA, { recursive: true, force: true })
app.setPath('userData', DATA)
app.on('window-all-closed', () => {})

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
function check(ok, name, extra) {
  results.push({ ok, name })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  ' + JSON.stringify(extra) : ''))
}

const store = createStore(() => DATA)
const ocr = createOcr({ app })
const IMAGE = path.join(__dirname, '..', 'tests', 'fixtures', 'scorecard.jpg')
const picks = { open: IMAGE }
const fakeDialog = {
  showOpenDialog: async () => (picks.open ? { canceled: false, filePaths: [picks.open] } : { canceled: true, filePaths: [] }),
  showSaveDialog: async () => ({ canceled: true })
}

let win = null
registerIpc({ store, getWindow: () => win, dialog: fakeDialog, ocr })

function makeWindow() {
  return new BrowserWindow({
    width: 1240,
    height: 860,
    show: true,
    frame: false,
    backgroundColor: '#08090b',
    webPreferences: {
      preload: path.join(__dirname, '..', 'electron', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // The app ships with sandbox: true. This container cannot start Chromium's
      // sandbox at all, so the harness turns it off to get a renderer it can
      // drive; everything else about the window is the real thing.
      sandbox: false
    }
  })
}

async function shot(name) {
  const img = await win.webContents.capturePage()
  const file = path.join('/downloads', name)
  fs.writeFileSync(file, img.toPNG())
  return file
}

app.whenReady().then(async () => {
  try {
    // A person who has finished setup, so the scan is reachable immediately.
    store.save({
      version: 3,
      tasks: [],
      profile: { name: 'Granth', level: 'college', degree: 'B.E. CSE', semester: 5, targetKind: 'cgpa', targetValue: 9, setupDone: true },
      curriculum: {},
      targetExam: { type: 'semester', name: 'Semester exams', date: null, endDate: null },
      results: { semesters: [], subjects: [], courses: [] },
      projects: [],
      sessions: [],
      routine: [],
      settings: { defaultRemind: 10, clock: '12', weekStart: 1, focusMinutes: 25, seenKeys: true, theme: 'midnight' },
      fired: []
    })

    win = makeWindow()
    await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
    await wait(1200)

    const info = await win.webContents.executeJavaScript('window.qwerty.info()')
    check(Boolean(info && info.ocr), 'main process reports the OCR model is present', { ocr: info && info.ocr, version: info && info.version })

    // The bridge the dialog uses is really there.
    const bridge = await win.webContents.executeJavaScript('typeof window.qwerty.ocr.recognize')
    check(bridge === 'function', 'preload exposes the scan bridge', { type: bridge })

    await win.webContents.executeJavaScript(`(() => {
      const b = document.querySelector('button[aria-label^="Study"]')
      if (b) b.click()
      return Boolean(b)
    })()`)
    await wait(600)

    const opened = await win.webContents.executeJavaScript(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /Scan a scorecard/i.test(x.textContent || ''))
      if (!b) return { clicked: false, buttons: [...document.querySelectorAll('button')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 40) }
      b.click()
      return { clicked: true }
    })()`)
    check(opened.clicked, 'the Study view offers a scan button and it opens the dialog', opened.clicked ? undefined : opened)
    await wait(500)
    await shot('qwerty-scan-1-drop.png')

    const picked = await win.webContents.executeJavaScript(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /Choose an image/i.test(x.textContent || ''))
      if (!b) return false
      b.click()
      return true
    })()`)
    check(picked, 'the drop zone has a working file picker')

    // Real OCR on the real card: wait for the review rows to appear.
    let rows = 0
    let waited = 0
    while (rows === 0 && waited < 90000) {
      await wait(1000)
      waited += 1000
      rows = await win.webContents.executeJavaScript("document.querySelectorAll('.scan-row').length")
    }
    check(rows === 31, 'all 31 subject rows reach the review screen', { rows, waitedMs: waited })
    await shot('qwerty-scan-2-review.png')

    const review = await win.webContents.executeJavaScript(`(() => {
      const groups = [...document.querySelectorAll('.scan-group')].map((g) => ({
        title: (g.querySelector('.scan-group-title') || {}).textContent,
        meta: (g.querySelector('.scan-group-meta') || {}).textContent,
        rows: g.querySelectorAll('.scan-row').length
      }))
      const first = document.querySelector('.scan-row')
      const vals = first ? [...first.querySelectorAll('input, select')].map((i) => i.value) : []
      const flagged = document.querySelectorAll('.scan-flag').length
      const save = [...document.querySelectorAll('button')].find((b) => /^Save \\d+ rows?/.test(b.textContent || ''))
      return { groups, firstRow: vals, flagged, saveLabel: save ? save.textContent.trim() : null, saveDisabled: save ? save.disabled : null }
    })()`)
    check(review.groups.length === 5, 'the review screen groups rows by semester', { groups: review.groups.map((g) => `${g.title}:${g.rows}`) })
    check(review.saveLabel === 'Save 31 rows', 'the save button counts what will be written', { label: review.saveLabel, disabled: review.saveDisabled })

    const saved = await win.webContents.executeJavaScript(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /^Save \\d+ rows?/.test(x.textContent || ''))
      if (!b || b.disabled) return false
      b.click()
      return true
    })()`)
    check(saved, 'Save is pressable once every row is clean')
    await wait(1200)
    await shot('qwerty-scan-3-saved.png')

    const data = store.load().data
    const courses = (data && data.results && data.results.courses) || []
    const sems = (data && data.results && data.results.semesters) || []
    check(courses.length === 31, 'the subjects are in the data file', { courses: courses.length })
    check(sems.length === 5, 'one SGPA per semester reached the results model', { semesters: sems.map((s) => `${s.label} ${s.sgpa}`) })

    const study = await win.webContents.executeJavaScript(`(() => {
      const rows = [...document.querySelectorAll('.course-row')].length
      const lede = (document.querySelector('.lede') || {}).textContent || ''
      const subjRows = document.querySelectorAll('.subj-table .subj-row').length
      const note = (document.querySelector('.scanned-note') || {}).textContent || ''
      const title = (document.querySelector('.page-title') || {}).textContent || ''
      return { courseRows: rows, subjRows, lede: lede.trim(), title: title.trim(), note: note.trim() }
    })()`)
    check(study.courseRows === 31, 'the Study view lists the scanned subjects under each SGPA', { rows: study.courseRows })
    check(study.subjRows === 1 && /^1 subject/.test(study.lede), 'semester 5 shows its one scanned subject, and says so', study)
    await shot('qwerty-scan-4-study.png')

    // A past semester, chosen from the semester strip.
    await win.webContents.executeJavaScript(`(() => {
      const b = [...document.querySelectorAll('.sem-key')].find((x) => x.textContent.trim() === '3')
      if (b) b.click()
      return Boolean(b)
    })()`)
    await wait(700)
    const sem3 = await win.webContents.executeJavaScript(`(() => {
      const rows = document.querySelectorAll('.subj-table .subj-row').length
      const lede = (document.querySelector('.lede') || {}).textContent || ''
      const title = (document.querySelector('.page-title') || {}).textContent || ''
      const first = [...document.querySelectorAll('.subj-table .subj-name')].map((x) => x.textContent.trim()).slice(0, 3)
      return { rows, lede: lede.trim(), title: title.trim(), first }
    })()`)
    check(sem3.rows === 7 && /^7 subjects/.test(sem3.lede), 'semester 3 lists its seven scanned subjects', sem3)
    await shot('qwerty-scan-5-semester-3.png')

    const failed = results.filter((r) => !r.ok).length
    console.log('')
    console.log(failed ? `RESULT: ${failed} failed, ${results.length - failed} passed` : `RESULT: all ${results.length} checks passed`)
    await ocr.stop()
    app.exit(failed ? 1 : 0)
  } catch (err) {
    console.log('E2E ERROR', err && err.stack ? err.stack : err)
    try {
      await ocr.stop()
    } catch (_) {}
    app.exit(1)
  }
})
