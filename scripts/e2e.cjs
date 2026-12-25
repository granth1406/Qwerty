'use strict'
// End-to-end check: boots the app, confirms a fresh install is genuinely empty,
// walks the setup flow, types a task into quick add with real key events,
// confirms it hit the JSON file, restarts, cycles themes, adds subjects, then
// exports and imports the data file through the real Settings buttons.
//
// The file pickers are answered by a fake `dialog` passed into registerIpc, so
// the same code path the app uses runs without a human clicking Open.
const { app, BrowserWindow } = require('electron')
const { createStore } = require('../electron/store.cjs')
const { registerIpc } = require('../electron/ipc.cjs')
const path = require('path')
const fs = require('fs')
const os = require('os')

app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')

const DATA = path.join(os.tmpdir(), 'qwerty-e2e')
fs.rmSync(DATA, { recursive: true, force: true })
app.setPath('userData', DATA)
// harness: never quit when a window closes
app.on('window-all-closed', () => {})

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
function check(ok, name, extra) {
  results.push({ ok, name, extra })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  ' + JSON.stringify(extra) : ''))
}

/* file pickers answered from here */
const picks = { open: null, save: null }
const fakeDialog = {
  showOpenDialog: async () => (picks.open ? { canceled: false, filePaths: [picks.open] } : { canceled: true, filePaths: [] }),
  showSaveDialog: async () => (picks.save ? { canceled: false, filePath: picks.save } : { canceled: true })
}

function makeWindow() {
  return new BrowserWindow({
    width: 1200,
    height: 840,
    show: true,
    frame: false,
    backgroundColor: '#08090b',
    webPreferences: {
      preload: path.join(__dirname, '..', 'electron', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
}

const DATA_FILE = path.join(DATA, 'qwerty-data.json')
const readData = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
const clickText = (win, selector, pattern) =>
  win.webContents.executeJavaScript(`(() => {
    const re = new RegExp(${JSON.stringify(pattern)}, 'i')
    const b = [...document.querySelectorAll(${JSON.stringify(selector)})].find(x => re.test(x.textContent))
    if (b) b.click()
    return Boolean(b)
  })()`)
const openSettings = (win) =>
  win.webContents.executeJavaScript(`(() => { const b = document.querySelector('button[aria-label="Settings"]'); if (b) b.click(); return Boolean(b) })()`)
const closeSettings = (win) =>
  win.webContents.executeJavaScript(`(() => { const b = document.querySelector('.popover-head button'); if (b) b.click(); return Boolean(b) })()`)
const typeInto = (win, selector, value) =>
  win.webContents.executeJavaScript(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)})
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, ${JSON.stringify(value)})
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return input.value
  })()`)

app.whenReady().then(async () => {
  registerIpc({
    store: createStore(() => app.getPath('userData')),
    getWindow: () => BrowserWindow.getAllWindows()[0] || null,
    dialog: fakeDialog
  })
  const index = path.join(__dirname, '..', 'dist', 'index.html')

  /* ---- first launch: empty, and asked to set up ---- */
  const win = makeWindow()
  await win.loadFile(index)
  await wait(1400)

  const setupOpen = await win.webContents.executeJavaScript(`Boolean(document.querySelector('.setup-panel'))`)
  check(setupOpen, 'first run asks to set up instead of assuming a course')
  const setupSteps = await win.webContents.executeJavaScript(`document.querySelectorAll('.setup-step').length`)
  check(setupSteps === 6, 'setup has the six steps', { setupSteps })
  const noSetupBypass = await win.webContents.executeJavaScript(`!document.querySelector('.setup-skip')`)
  check(noSetupBypass, 'first-run setup has no skip or bypass button')
  const firstStepNoOptional = await win.webContents.executeJavaScript(`! /optional/i.test(document.querySelector('.setup-body').innerText)`)
  check(firstStepNoOptional, 'school-or-college step has no optional label')

  const freshData = readData()
  check(Array.isArray(freshData.tasks) && freshData.tasks.length === 0, 'first launch writes an empty task list', { tasks: freshData.tasks.length })
  check(freshData.projects.length === 0 && freshData.routine.length === 0, 'no pre-filled projects or routine', {
    projects: freshData.projects.length,
    routine: freshData.routine.length
  })
  check(freshData.results.semesters.length === 0 && freshData.results.subjects.length === 0, 'no pre-filled results', {
    semesters: freshData.results.semesters.length
  })
  const semCounts = Object.keys(freshData.curriculum).map((n) => freshData.curriculum[n].subjects.length)
  check(semCounts.every((n) => n === 0), 'no pre-filled subjects in any semester', { semCounts })
  check(freshData.profile.name === '' && freshData.profile.degree === '' && freshData.targetExam.name === '', 'no name, course or target exam baked in', {
    name: freshData.profile.name,
    degree: freshData.profile.degree,
    exam: freshData.targetExam.name
  })

  const firstStepBlocked = await win.webContents.executeJavaScript(`(() => {
    const b = document.querySelector('.setup-foot .primary-btn')
    const step = document.querySelector('.setup-step.is-now')?.textContent.trim()
    if (b) b.click()
    return Boolean(b && b.disabled && step === '1You')
  })()`)
  check(firstStepBlocked, 'school or college must be chosen before continuing')
  await clickText(win, '.setup-opt', '^School')
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(250)
  const classStepBlocked = await win.webContents.executeJavaScript(`(() => {
    const b = document.querySelector('.setup-foot .primary-btn')
    const isCourseStep = document.querySelector('.setup-step.is-now')?.textContent.includes('Course')
    if (b) b.click()
    return Boolean(b && b.disabled && isCourseStep)
  })()`)
  check(classStepBlocked, 'school class must be chosen before continuing')
  const classStepNoOptional = await win.webContents.executeJavaScript(`! /optional/i.test(document.querySelector('.setup-body').innerText)`)
  check(classStepNoOptional, 'school class step has no optional label')
  await clickText(win, '.setup-opt', 'Class 10')
  const classSelectedEnablesNext = await win.webContents.executeJavaScript(`!document.querySelector('.setup-foot .primary-btn').disabled`)
  check(classSelectedEnablesNext, 'choosing a class enables Continue')
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .ghost-btn').click()`)
  await clickText(win, '.setup-opt', 'College')
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(250)
  const degreeStepBlocked = await win.webContents.executeJavaScript(`(() => {
    const b = document.querySelector('.setup-foot .primary-btn')
    const input = document.querySelector('.setup-fields input')
    const isCourseStep = document.querySelector('.setup-step.is-now')?.textContent.includes('Course')
    if (b) b.click()
    return Boolean(b && b.disabled && input && !input.value && isCourseStep)
  })()`)
  check(degreeStepBlocked, 'college degree must be entered before continuing')
  const degreeStepNoOptional = await win.webContents.executeJavaScript(`! /optional/i.test(document.querySelector('.setup-body').innerText)`)
  check(degreeStepNoOptional, 'college degree step has no optional label')
  await typeInto(win, '.setup-fields input', 'B.E. CSE')
  await clickText(win, '.chip-row .pick', '^5$')
  const degreeSelectedEnablesNext = await win.webContents.executeJavaScript(`!document.querySelector('.setup-foot .primary-btn').disabled`)
  check(degreeSelectedEnablesNext, 'entering a degree enables Continue')

  /* target exam step, then the subjects step: left blank on purpose, because
     the app has to survive zero subjects */
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(250)
  const examStep = await win.webContents.executeJavaScript(`document.querySelector('.setup-step.is-now')?.innerText || ''`)
  check(/Target exam/i.test(examStep), 'the flow asks about the target exam before subjects', { examStep })
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(250)
  const subjectRows = await win.webContents.executeJavaScript(`document.querySelectorAll('.setup-srow').length`)
  const subjectRowsBlank = await win.webContents.executeJavaScript(`[...document.querySelectorAll('.setup-srow')].every(row => {
    const inputs = [...row.querySelectorAll('input')]
    return !inputs[0].value && !inputs[2].value
  })`)
  check(subjectRows > 0 && subjectRowsBlank, 'subject rows start with no name and no exam date', { subjectRows })
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(250)

  /* result target: starts empty, and cannot be skipped */
  const targetEmpty = await win.webContents.executeJavaScript(`(() => {
    const i = document.querySelector('.setup-target input')
    const b = document.querySelector('.setup-foot .primary-btn')
    return { value: i ? i.value : 'missing', disabled: b ? b.disabled : null }
  })()`)
  check(targetEmpty.value === '' && targetEmpty.disabled === true, 'target starts blank and blocks Continue', targetEmpty)
  await typeInto(win, '.setup-target input', '9')
  const targetFilled = await win.webContents.executeJavaScript(`!document.querySelector('.setup-foot .primary-btn').disabled`)
  check(targetFilled, 'entering a target enables Continue')
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(250)
  const sgpaRows = await win.webContents.executeJavaScript(`(() => {
    const rows = [...document.querySelectorAll('.setup-srow input')]
    return { count: rows.length, allBlank: rows.every(i => !i.value) }
  })()`)
  check(sgpaRows.count > 0 && sgpaRows.allBlank, 'past-results rows start blank', sgpaRows)
  await win.webContents.executeJavaScript(`document.querySelector('.setup-foot .primary-btn').click()`)
  await wait(900)
  const setupComplete = await win.webContents.executeJavaScript(`(() => ({
    open: Boolean(document.querySelector('.setup-panel')),
    currentStep: document.querySelector('.setup-step.is-now')?.innerText,
    buttonText: document.querySelector('.setup-foot .primary-btn')?.innerText,
    disabled: document.querySelector('.setup-foot .primary-btn')?.disabled
  }))()`)
  check(!setupComplete.open, 'setup completes only after required answers are provided', setupComplete)

  const afterSetup = readData()
  check(afterSetup.profile.setupDone === true && afterSetup.profile.degree === 'B.E. CSE', 'setup wrote the course', {
    degree: afterSetup.profile.degree
  })
  check(afterSetup.curriculum[String(afterSetup.profile.semester)].subjects.length === 0, 'finishing setup with no subjects leaves zero subjects')
  check(afterSetup.results.semesters.length === 0, 'skipping past results stores none')

  const legendOpen = await win.webContents.executeJavaScript(`Boolean(document.querySelector('.keys-modal'))`)
  check(legendOpen, 'shortcut legend opens after required setup')
  await win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`)
  await wait(300)

  const rendered = await win.webContents.executeJavaScript(`document.querySelectorAll('.task').length`)
  check(rendered === 0, 'the app opens with no tasks at all', { tasksInDom: rendered })
  const emptyBody = await win.webContents.executeJavaScript(`document.body.innerText`)
  check(/Nothing on the list yet|Nothing scheduled ahead/i.test(emptyBody), 'empty day shows an empty state, not placeholder data')

  const routineRows = await win.webContents.executeJavaScript(`document.querySelectorAll('.routine-row').length`)
  check(routineRows === 0, 'no routine steps are pre-filled', { routineRows })

  /* ---- empty app survives every view ---- */
  const viewProbe = await win.webContents.executeJavaScript(`(async () => {
    const out = {}
    const press = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
    const snap = (name) => { out[name] = { len: document.querySelector('.main').innerText.trim().length, text: document.querySelector('.main').innerText.slice(0, 60) } }
    press('2'); await new Promise(r => setTimeout(r, 350)); snap('week')
    press('3'); await new Promise(r => setTimeout(r, 350)); snap('month')
    press('4'); await new Promise(r => setTimeout(r, 400)); snap('study')
    press('5'); await new Promise(r => setTimeout(r, 350)); snap('tasks')
    press('1'); await new Promise(r => setTimeout(r, 350)); snap('day')
    return out
  })()`)
  const viewsAlive = Object.entries(viewProbe).every(([, v]) => v.len > 20)
  check(viewsAlive, 'every view renders with zero subjects, results and tasks', viewProbe)

  const studyText = await win.webContents.executeJavaScript(`(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }))
    await new Promise(r => setTimeout(r, 400))
    return document.querySelector('.main').innerText
  })()`)
  check(/No subjects yet/i.test(studyText), 'study view asks for subjects instead of inventing them')
  check(!/SGPA needed this semester/i.test(studyText), 'no invented "SGPA needed" without past results')
  check(!/NaN|undefined|Infinity/.test(studyText), 'no NaN or undefined leaks into the study view', {
    sample: (studyText.match(/.{0,40}(NaN|undefined|Infinity).{0,40}/) || [''])[0]
  })
  await win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))`)
  await wait(300)

  /* ---- quick add with real keystrokes ---- */
  await win.webContents.executeJavaScript(`(() => { const i = document.querySelector('.quickadd-box input'); i.focus(); return document.activeElement === i })()`)
  const typed = 'e2e persistence check tomorrow 6pm'
  for (const ch of typed) {
    win.webContents.sendInputEvent({ type: 'char', keyCode: ch })
    await wait(10)
  }
  await wait(200)
  const value = await win.webContents.executeJavaScript(`document.querySelector('.quickadd-box input').value`)
  check(value === typed, 'quick add accepted typing', { value })

  const preview = await win.webContents.executeJavaScript(`document.querySelector('.quickadd-hint').innerText`)
  check(/tomorrow/i.test(preview) && /6:00 pm/i.test(preview), 'natural language parsed in preview', { preview })

  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Return' })
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Return' })
  await wait(1000)

  /* ---- persistence on disk ---- */
  const exists = fs.existsSync(DATA_FILE)
  check(exists, 'data file exists in userData', { file: DATA_FILE })
  let data = null
  if (exists) data = readData()
  const added = data ? data.tasks.find((t) => t.title.toLowerCase() === 'e2e persistence check') : null
  check(Boolean(added), 'task written to JSON', added ? { date: added.date, time: added.time, priority: added.priority } : null)

  /* ---- restart ---- */
  win.destroy()
  await wait(300)
  const win2 = makeWindow()
  await win2.loadFile(index)
  await wait(1400)
  const reloaded = await win2.webContents.executeJavaScript(`(async () => (await window.qwerty.load()).data)()`)
  const survived = reloaded && reloaded.tasks.find((t) => t.title.toLowerCase() === 'e2e persistence check')
  check(Boolean(survived), 'task still in the data after restart', survived ? { date: survived.date, time: survived.time } : null)
  await win2.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))`)
  await wait(500)
  const body = await win2.webContents.executeJavaScript(`document.body.innerText`)
  check(/E2e persistence check/i.test(body), 'task renders on its own day after restart')
  const legendAgain = await win2.webContents.executeJavaScript(`Boolean(document.querySelector('.keys-modal'))`)
  check(!legendAgain, 'legend does not reopen after it was seen')
  const setupAgain = await win2.webContents.executeJavaScript(`Boolean(document.querySelector('.setup-panel'))`)
  check(!setupAgain, 'setup does not reopen on the second launch')

  /* ---- themes ---- */
  const themeBefore = await win2.webContents.executeJavaScript(`document.documentElement.getAttribute('data-theme')`)
  check(themeBefore === 'quiet', 'default theme is the calm one', { themeBefore })
  await win2.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'T', shiftKey: true }))`)
  await wait(500)
  const themeAfter = await win2.webContents.executeJavaScript(`document.documentElement.getAttribute('data-theme')`)
  check(themeAfter !== themeBefore, 'Shift+T cycles the theme', { themeAfter })
  await wait(500)
  const savedTheme = readData().settings.theme
  check(savedTheme === themeAfter, 'theme written to the JSON store', { savedTheme })

  await win2.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'G', shiftKey: true }))`)
  await wait(600)
  const galleryCount = await win2.webContents.executeJavaScript(`document.querySelectorAll('.gcard').length`)
  check(galleryCount === 10, 'gallery shows ten themes with previews', { galleryCount })
  await win2.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`)
  await wait(300)

  /* ---- subjects and semesters ---- */
  await win2.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }))`)
  await wait(700)
  const semKeys = await win2.webContents.executeJavaScript(`document.querySelectorAll('.sem-key').length`)
  check(semKeys === 8, 'semester switcher offers 1 to 8', { semKeys })
  const subjBefore = await win2.webContents.executeJavaScript(`document.querySelectorAll('.subj-row').length`)
  check(subjBefore === 0, 'the current semester starts with no subjects', { subjBefore })

  await win2.webContents.executeJavaScript(`(() => {
    const card = [...document.querySelectorAll('.card')].find(c => /^Subjects/.test(c.textContent.trim()))
    const add = card && [...card.querySelectorAll('button')].find(b => /Add/.test(b.textContent))
    if (add) add.click()
    return Boolean(add)
  })()`)
  await wait(500)
  await typeInto(win2, '.drawer input', 'Compilers')
  await wait(200)
  await win2.webContents.executeJavaScript(`(() => {
    const form = document.querySelector('.drawer')
    const submit = form && form.querySelector('button[type=submit]')
    if (submit) submit.click()
    return Boolean(submit)
  })()`)
  await wait(700)
  const subj1 = await win2.webContents.executeJavaScript(`document.querySelectorAll('.subj-row').length`)
  check(subj1 === 1, 'a subject can be added', { subj1 })

  await win2.webContents.executeJavaScript(`(() => { const b = [...document.querySelectorAll('.sem-key')].find(x => x.textContent.trim() === '6'); if (b) b.click(); return true })()`)
  await wait(500)
  const subj6 = await win2.webContents.executeJavaScript(`document.querySelectorAll('.subj-row').length`)
  check(subj6 === 0, 'the next semester starts empty', { subj6 })
  const semBefore = readData().profile.semester

  /* ---- export ---- */
  const exportPath = path.join(os.tmpdir(), 'qwerty-e2e-export.json')
  fs.rmSync(exportPath, { force: true })
  picks.save = exportPath
  await openSettings(win2)
  await wait(400)
  const exportClicked = await clickText(win2, '.popover button', '^\\s*Export')
  await wait(700)
  check(exportClicked && fs.existsSync(exportPath), 'Settings → Export writes a file', { exportPath })
  const exported = fs.existsSync(exportPath) ? JSON.parse(fs.readFileSync(exportPath, 'utf8')) : null
  check(Boolean(exported && exported.profile && exported.curriculum), 'the exported file is a full data file', {
    semesters: exported ? Object.keys(exported.curriculum).length : 0
  })
  check(Boolean(exported && exported.curriculum['5'].subjects.some((s) => s.name === 'Compilers')), 'the export carries the subjects just added')
  const toastAfterExport = await win2.webContents.executeJavaScript(`document.querySelector('.toast-text')?.innerText || ''`)
  check(/Exported to/i.test(toastAfterExport), 'export confirms where it wrote', { toastAfterExport })

  /* ---- import ---- */
  const importFixture = path.join(os.tmpdir(), 'qwerty-e2e-import.json')
  const fixture = {
    version: 3,
    tasks: [{ id: 'i1', title: 'Imported task', date: '2026-12-20', time: '10:00', priority: 'high', category: 'Study' }],
    profile: { name: 'Sam', level: 'college', degree: 'B.E. CSE', semester: 3, targetKind: 'cgpa', targetValue: 8.5, setupDone: true },
    curriculum: {
      '3': {
        subjects: [
          { name: 'Algorithms', credits: 4, exam: '2027-01-12' },
          { name: 'Databases', credits: 3, exam: '2027-01-16' },
          { name: 'Networks', credits: 3, exam: null }
        ],
        sgpa: null
      }
    },
    results: { semesters: [{ label: 'Sem 1', sgpa: 7.9 }, { label: 'Sem 2', sgpa: 8.2 }], subjects: [] },
    projects: ['Thesis', 'Portfolio'],
    routine: [{ id: 'r1', label: 'Read 20 pages', doneDate: null }],
    settings: { theme: 'quiet', clock: '12', weekStart: 1 },
    targetExam: { type: 'semester', name: 'Semester 3 exams', date: '2027-01-12', endDate: '2027-01-20' }
  }
  fs.writeFileSync(importFixture, JSON.stringify(fixture, null, 2), 'utf8')
  picks.open = importFixture
  const importClicked = await clickText(win2, '.popover button', '^\\s*Import')
  await wait(800)
  const confirmOpen = await win2.webContents.executeJavaScript(`Boolean(document.querySelector('.imp-modal'))`)
  check(importClicked && confirmOpen, 'Import asks before replacing anything')
  const confirmText = await win2.webContents.executeJavaScript(`document.querySelector('.imp-modal')?.innerText || ''`)
  check(/3/.test(confirmText) && /Replace everything/i.test(confirmText), 'the confirmation says what is in the file', {
    firstLines: confirmText.split('\n').slice(0, 6)
  })
  const beforeConfirm = readData().profile.semester
  await clickText(win2, '.imp-actions .primary-btn', 'Replace everything')
  await wait(900)
  const afterImport = readData()
  const importedSubjects = afterImport.curriculum['3'].subjects
  check(importedSubjects.length === 3, 'import replaced the data with the file', { subjects: importedSubjects.map((s) => s.name) })
  check(afterImport.profile.semester === 3 && afterImport.profile.degree === 'B.E. CSE', 'import brought its course and semester', {
    semester: afterImport.profile.semester,
    beforeConfirm
  })
  check(afterImport.results.semesters.length === 2, 'import brought its past results', { sems: afterImport.results.semesters.length })
  check(afterImport.projects.length === 2 && afterImport.tasks.some((t) => t.title === 'Imported task'), 'import brought projects and tasks', {
    projects: afterImport.projects
  })
  const confirmGone = await win2.webContents.executeJavaScript(`!document.querySelector('.imp-modal')`)
  check(confirmGone, 'the confirmation closes after importing')
  await wait(500)
  const importedView = await win2.webContents.executeJavaScript(`document.body.innerText`)
  check(/Algorithms/.test(importedView) || /3 subjects/.test(importedView), 'the imported subjects render in the app')
  check(!/Compilers/.test(importedView), 'the previous subject list is gone', {
    compilers: /Compilers/.test(importedView)
  })

  /* ---- a file that is not a Qwerty file is refused ---- */
  const junkPath = path.join(os.tmpdir(), 'qwerty-e2e-junk.json')
  fs.writeFileSync(junkPath, JSON.stringify({ hello: 'world' }), 'utf8')
  picks.open = junkPath
  await openSettings(win2)
  await wait(400)
  await clickText(win2, '.popover button', '^\\s*Import')
  await wait(700)
  const junkToast = await win2.webContents.executeJavaScript(`document.querySelector('.toast-text')?.innerText || ''`)
  const junkModal = await win2.webContents.executeJavaScript(`Boolean(document.querySelector('.imp-modal'))`)
  check(/not a Qwerty data file/i.test(junkToast) && !junkModal, 'a JSON file that is not Qwerty data is refused', { junkToast })
  const stillImported = readData().curriculum['3'].subjects.length
  check(stillImported === 3, 'a refused import changes nothing', { stillImported })

  /* ---- import survives a restart ---- */
  win2.destroy()
  await wait(300)
  const win3 = makeWindow()
  await win3.loadFile(index)
  await wait(1400)
  const afterRestart = await win3.webContents.executeJavaScript(`(async () => (await window.qwerty.load()).data)()`)
  check(afterRestart.curriculum['3'].subjects.length === 3, 'imported data survives a restart')
  const themeRestart = await win3.webContents.executeJavaScript(`document.documentElement.getAttribute('data-theme')`)
  check(themeRestart === 'quiet', 'the theme from the imported file survives a restart', { themeRestart, imported: 'quiet', beforeImport: savedTheme })

  /* ---- notification ---- */
  const notif = await win3.webContents.executeJavaScript(
    `window.qwerty.notify({ title: 'Qwerty reminder', body: 'Test notification path' })`
  )
  check(Boolean(notif && notif.shown), 'desktop notification fired', notif)

  const failed = results.filter((r) => !r.ok)
  console.log('')
  console.log(failed.length ? `RESULT: ${failed.length} FAILED` : 'RESULT: ALL PASS')
  app.exit(failed.length ? 1 : 0)
}).catch((err) => {
  console.log('HARNESS ERROR: ' + (err && err.stack ? err.stack : err))
  app.exit(1)
})
