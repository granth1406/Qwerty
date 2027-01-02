'use strict'
// Plain node tests: parsing, the task model, the JSON store, the theme system
// and the semester/result maths.
const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createStore } = require('../electron/store.cjs')

let pass = 0
let fail = 0
function t(name, fn) {
  try {
    fn()
    pass++
    console.log('ok   ' + name)
  } catch (err) {
    fail++
    console.log('FAIL ' + name + ' -> ' + err.message)
  }
}

function lum(hex) {
  const h = String(hex).replace('#', '')
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const ch = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
  const lin = ch.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}
function contrast(a, b) {
  const la = lum(a)
  const lb = lum(b)
  const hi = Math.max(la, lb)
  const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}

;(async () => {
  const { parseQuickAdd } = await import('../src/lib/parse.mjs')
  const model = await import('../src/lib/model.mjs')
  const dates = await import('../src/lib/dates.mjs')
  const subjects = await import('../src/lib/subjects.mjs')
  const themes = await import('../src/lib/themes.mjs')
  const academics = await import('../src/lib/academics.mjs')
  const transfer = await import('../src/lib/transfer.mjs')
  const today = '2026-12-20'

  t('parses "maths revision tomorrow 6pm"', () => {
    const r = parseQuickAdd('maths revision tomorrow 6pm', { todayKey: today })
    assert.strictEqual(r.title, 'Maths revision')
    assert.strictEqual(r.date, '2026-12-21')
    assert.strictEqual(r.time, '18:00')
  })

  t('parses repeats, category and priority', () => {
    const r = parseQuickAdd('gym every monday 7am #health !high', { todayKey: today })
    assert.strictEqual(r.recurrence.freq, 'weekly')
    assert.strictEqual(r.recurrence.weekday, 1)
    assert.strictEqual(r.category, 'Health')
    assert.strictEqual(r.priority, 'high')
    assert.strictEqual(r.time, '07:00')
  })

  t('leaves a plain title alone', () => {
    const r = parseQuickAdd('Read 20 pages', { todayKey: today })
    assert.strictEqual(r.title, 'Read 20 pages')
    assert.strictEqual(r.date, today)
    assert.strictEqual(r.time, null)
  })

  t('date helpers round-trip a week', () => {
    assert.strictEqual(dates.startOfWeek('2026-12-20', 1), '2026-12-14')
    assert.strictEqual(dates.addDays('2026-12-31', 1), '2027-01-01')
    assert.strictEqual(dates.weekDays('2026-12-20', 1).length, 7)
    assert.strictEqual(dates.monthMatrix('2026-12-20', 1).length, 42)
  })

  t('recurring task produces the next occurrence', () => {
    const task = model.makeTask({ title: 'Gym', date: today, time: '07:00', recurrence: { freq: 'daily', interval: 1 } })
    const next = model.nextOccurrence(task, today)
    assert.strictEqual(next.date, '2026-12-21')
    assert.strictEqual(next.done, false)
    assert.strictEqual(next.seriesId, task.id)
    assert.notStrictEqual(next.id, task.id)
  })

  /* ---------------- themes ---------------- */

  t('one palette, every token present, dark and readable', () => {
    const k = themes.THEME.tokens
    for (const key of ['bg', 'ink-0', 'ink', 'ink-2', 'accent', 'card-bg', 'line', 'font-sans', 'r', 'shadow-pop']) {
      assert.ok(key in k, `missing token ${key}`)
    }
    assert.strictEqual(themes.THEME.id, 'studio')
    assert.strictEqual(themes.THEME.scheme, 'dark')
    const vars = themes.themeVars()
    assert.strictEqual(vars['--accent'], k['accent'])
    assert.strictEqual(Object.keys(vars).length, Object.keys(k).length)
  })

  t('the palette is the only theme: no ids, no cycling', () => {
    assert.strictEqual(themes.THEMES, undefined)
    assert.strictEqual(themes.themeById, undefined)
    assert.strictEqual(themes.nextThemeId, undefined)
  })

  t('accent is readable against its own ink', () => {
    const k = themes.THEME.tokens
    const c = contrast(k['accent-ink'], k['accent'])
    assert.ok(c >= 3.2, `accent-ink on accent ${Math.round(c * 10) / 10}`)
  })

  t('themeVars turns tokens into custom properties', () => {
    const vars = themes.themeVars()
    assert.strictEqual(vars['--bg'], themes.THEME.tokens['bg'])
    assert.ok(vars['--font-display'].includes('Segoe UI'))
  })

  /* ---------------- curriculum, subjects, semesters ---------------- */

  t('state normalisation survives junk', () => {
    const s = model.normalizeState({ tasks: [{ title: 'x', date: 'not-a-date' }, null, 5], settings: { clock: 'nope' }, sessions: [{ minutes: -3 }] })
    assert.strictEqual(s.tasks.length, 1)
    assert.strictEqual(s.settings.clock, '12')
    assert.strictEqual('theme' in s.settings, false, 'no theme setting survives')
    assert.strictEqual(s.sessions.length, 0)
    assert.strictEqual(s.curriculum['5'].subjects.length, 0, 'no preloaded subjects')
  })

  t('a fresh state carries nothing about anyone', () => {
    const s = model.defaultState()
    assert.strictEqual(s.tasks.length, 0, 'no sample tasks')
    assert.strictEqual(s.projects.length, 0, 'no projects')
    assert.strictEqual(s.routine.length, 0, 'no routine')
    assert.strictEqual(s.results.semesters.length, 0, 'no SGPA history')
    assert.strictEqual(s.results.subjects.length, 0)
    assert.strictEqual(s.targetExam.name, '', 'no target exam name')
    assert.strictEqual(s.targetExam.date, null)
    assert.strictEqual(s.profile.setupDone, false)
    assert.strictEqual(s.profile.name, '')
    assert.strictEqual(s.profile.degree, '')
    assert.strictEqual(s.profile.level, '')
    assert.strictEqual(s.profile.targetValue, 0)
    for (const n of Object.keys(s.curriculum)) assert.strictEqual(s.curriculum[n].subjects.length, 0, `semester ${n} empty`)
    assert.strictEqual('theme' in s.settings, false, 'no theme setting at all')
  })

  t('the source carries no seed of any kind', () => {
    const libDir = path.join(__dirname, '..', 'src', 'lib')
    assert.strictEqual(fs.existsSync(path.join(libDir, 'seed.mjs')), false, 'no seed module')
    const bannedExports = /export\s+const\s+(SUBJECTS|PROJECTS|ROUTINE|TARGET_EXAM|SEMESTER)\b/
    const offenders = []
    for (const file of fs.readdirSync(libDir)) {
      if (!file.endsWith('.mjs')) continue
      if (bannedExports.test(fs.readFileSync(path.join(libDir, file), 'utf8'))) offenders.push(file)
    }
    assert.strictEqual(offenders.length, 0, offenders.join(', '))
  })

  t('a v2 flat subject list migrates into the current semester', () => {
    const v2 = { version: 2, tasks: [], subjects: [{ id: 'a', name: 'Physics', credits: 4, exam: '2027-01-10' }], settings: { cgpaTarget: 8.5 } }
    const s = model.normalizeState(v2)
    assert.strictEqual(s.version, 3)
    assert.strictEqual(s.curriculum[String(s.profile.semester)].subjects.length, 1)
    assert.strictEqual(s.curriculum[String(s.profile.semester)].subjects[0].name, 'Physics')
    assert.strictEqual(s.profile.setupDone, true)
    assert.strictEqual(s.profile.targetValue, 8.5)
    assert.strictEqual(s.curriculum['2'].subjects.length, 0)
  })

  t('each semester keeps its own subjects', () => {
    let s = model.normalizeState({
      profile: { level: 'college', degree: 'B.E. CSE', semester: 5, setupDone: true, targetValue: 9 },
      curriculum: { '5': { subjects: [{ name: 'Physics', credits: 4 }, { name: 'Maths', credits: 3 }], sgpa: null } }
    })
    assert.strictEqual(academics.subjectsOf(s).length, 2)
    s = { ...s, profile: { ...s.profile, semester: 6 } }
    assert.strictEqual(academics.subjectsOf(s).length, 0)
    s = { ...s, curriculum: { ...s.curriculum, '6': { subjects: [subjects.makeSubject({ name: 'Compilers', credits: 4 })], sgpa: null } } }
    assert.strictEqual(academics.subjectsOf(s).length, 1)
    s = { ...s, profile: { ...s.profile, semester: 5 } }
    assert.strictEqual(academics.subjectsOf(s).length, 2, 'semester 5 untouched')
    assert.strictEqual(academics.subjectsOf(s)[0].name, 'Physics')
  })

  t('an empty subject list stays empty', () => {
    const seven = [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }, { name: 'E' }, { name: 'F' }, { name: 'G' }]
    assert.strictEqual(subjects.normalizeSubjects([], seven).length, 0)
    assert.strictEqual(subjects.normalizeSubjects(undefined, seven).length, 7)
    assert.strictEqual(subjects.normalizeSubjects(undefined, []).length, 0)
  })

  t('new subjects get a stable colour and sane fields', () => {
    const a = subjects.makeSubject({ name: 'Physics', credits: '4', exam: '2027-03-01' })
    const b = subjects.makeSubject({ name: 'Physics', credits: 4 })
    assert.strictEqual(a.color, b.color)
    assert.strictEqual(a.credits, 4)
    assert.strictEqual(a.exam, '2027-03-01')
    assert.strictEqual(subjects.makeSubject({ name: 'X', credits: 99 }).credits, 12)
  })

  t('the grade scale is the only constant', () => {
    assert.ok(/O=10/.test(subjects.GRADE_SCALE))
  })

  /* ---------------- the maths ---------------- */

  t('CGPA: what this semester needs to hit the target', () => {
    const results = { semesters: [{ label: 'Sem 1', sgpa: 8.6 }, { label: 'Sem 2', sgpa: 8.9 }, { label: 'Sem 3', sgpa: 8.75 }], subjects: [] }
    const r = academics.requiredNext({ profile: { targetKind: 'cgpa', targetValue: 9 }, results, thisCredits: 24 })
    assert.strictEqual(r.have, 8.75)
    assert.strictEqual(r.needed, 9.75)
    assert.strictEqual(r.reachable, true)
    const hard = academics.requiredNext({ profile: { targetKind: 'cgpa', targetValue: 9.9 }, results, thisCredits: 24 })
    assert.strictEqual(hard.reachable, false)
  })

  t('percentage: what the next exam needs', () => {
    const results = { semesters: [], subjects: [{ name: 'Maths', marks: 80, outOf: 100 }, { name: 'Physics', marks: 70, outOf: 100 }] }
    const r = academics.requiredNext({ profile: { targetKind: 'percentage', targetValue: 90 }, results })
    assert.strictEqual(r.have, 75)
    assert.strictEqual(r.needed, 100)
    assert.strictEqual(r.count, 2)
  })

  t('weakest subject earns more study time', () => {
    const results = { semesters: [], subjects: [{ name: 'Maths', marks: 90, outOf: 100 }, { name: 'Physics', marks: 55, outOf: 100 }] }
    const f = academics.weaknessFactors([{ name: 'Maths' }, { name: 'Physics' }, { name: 'Chemistry' }], results)
    assert.ok(f.Physics > 1, 'physics should be boosted')
    assert.ok(f.Maths <= 1, 'maths should not be boosted')
    assert.strictEqual(f.Chemistry, undefined)
  })

  t('study blocks follow the weakness weighting', () => {
    const subs = [
      { id: 'a', name: 'Maths', credits: 3, exam: '2027-01-10' },
      { id: 'b', name: 'Physics', credits: 3, exam: '2027-01-10' }
    ]
    const withFactor = subjects.suggestBlocks(subs, [], today, 4, { Physics: 1.8 })
    const plain = subjects.suggestBlocks(subs, [], today, 4, {})
    assert.strictEqual(withFactor[0].subject, 'Physics')
    assert.strictEqual(plain[0].subject, 'Maths')
    assert.ok(withFactor[0].minutes > plain[0].minutes)
  })

  t('an empty app asks for numbers instead of inventing them', () => {
    const s = model.defaultState()
    const ins = academics.planInsight(s)
    assert.strictEqual(ins.subjects.length, 0)
    assert.strictEqual(ins.credits, 0)
    assert.strictEqual(ins.required, null, 'no SGPAs, so no required SGPA')
    assert.strictEqual(academics.historyAverage(s.results), null)
    assert.strictEqual(academics.marksAverage(s.results), null)
    assert.strictEqual(subjects.suggestBlocks([], [], today, 4, {}).length, 0)
    assert.strictEqual(subjects.streakDays([], [], today), 0)
    assert.strictEqual(academics.weaknessFactors([], s.results) && Object.keys(academics.weaknessFactors([], s.results)).length, 0)
  })

  t('planInsight reports the gap for the selected semester only', () => {
    const s = model.normalizeState({
      profile: { level: 'college', degree: 'B.E. CSE', semester: 5, setupDone: true, targetValue: 9 },
      curriculum: {
        '5': {
          subjects: [
            { name: 'A', credits: 3, exam: '2027-01-05' },
            { name: 'B', credits: 4, exam: '2027-01-08' },
            { name: 'C', credits: 3, exam: '2027-01-12' },
            { name: 'D', credits: 3, exam: null },
            { name: 'E', credits: 4, exam: null },
            { name: 'F', credits: 4, exam: null },
            { name: 'G', credits: 3, exam: null }
          ],
          sgpa: null
        }
      },
      results: { semesters: [{ label: 'Sem 1', sgpa: 8.6 }, { label: 'Sem 2', sgpa: 8.9 }, { label: 'Sem 3', sgpa: 8.75 }], subjects: [] }
    })
    const ins = academics.planInsight(s)
    assert.strictEqual(ins.subjects.length, 7)
    assert.strictEqual(ins.credits, 24)
    assert.strictEqual(ins.required.needed, 9.75)
    const sem6 = { ...s, profile: { ...s.profile, semester: 6 } }
    assert.strictEqual(academics.planInsight(sem6).credits, 0)
  })

  /* ---------------- import and export ---------------- */

  t('only a Qwerty file is accepted as an import', () => {
    assert.strictEqual(transfer.looksLikeData(null), false)
    assert.strictEqual(transfer.looksLikeData('text'), false)
    assert.strictEqual(transfer.looksLikeData([1, 2, 3]), false)
    assert.strictEqual(transfer.looksLikeData({ hello: 'world' }), false)
    assert.strictEqual(transfer.looksLikeData({ tasks: [] }), true)
    assert.strictEqual(transfer.looksLikeData({ profile: {} }), true)
    assert.strictEqual(transfer.looksLikeData(model.defaultState()), true)
  })

  t('a data file round-trips through JSON unchanged', () => {
    const s = model.normalizeState({
      profile: { name: 'Sam', level: 'college', degree: 'B.E. CSE', semester: 5, setupDone: true, targetValue: 9 },
      curriculum: { '5': { subjects: [{ name: 'Physics', credits: 4, exam: '2027-01-10' }], sgpa: null } },
      results: { semesters: [{ label: 'Sem 4', sgpa: 8.5 }], subjects: [] },
      projects: ['Thesis'],
      routine: [{ id: 'r1', label: 'Read', doneDate: null }]
    })
    const back = model.normalizeState(JSON.parse(JSON.stringify(s)))
    assert.strictEqual(back.profile.name, 'Sam')
    assert.strictEqual(back.curriculum['5'].subjects[0].name, 'Physics')
    assert.strictEqual(back.curriculum['5'].subjects[0].exam, '2027-01-10')
    assert.strictEqual(back.results.semesters[0].sgpa, 8.5)
    assert.strictEqual(back.projects[0], 'Thesis')
    assert.strictEqual(back.routine[0].label, 'Read')
  })

  t('the import summary counts what will land', () => {
    const s = model.normalizeState({
      profile: { name: 'Sam', level: 'college', degree: 'B.E. CSE', semester: 5, setupDone: true, targetValue: 9 },
      curriculum: { '5': { subjects: [{ name: 'Physics', credits: 4 }, { name: 'Maths', credits: 3 }], sgpa: null } },
      results: { semesters: [{ label: 'Sem 4', sgpa: 8.5 }], subjects: [] },
      projects: ['Thesis'],
      tasks: [{ title: 'One' }, { title: 'Two' }]
    })
    const sum = transfer.summarizeState(s)
    assert.deepStrictEqual(sum, { name: 'Sam', course: 'B.E. CSE', semester: 5, tasks: 2, subjects: 2, results: 1, projects: 1 })
    const d = transfer.describeImport(sum, transfer.summarizeState(model.defaultState()))
    assert.ok(d.inside.includes('2 subjects'))
    assert.strictEqual(d.replaces, 'an empty app')
  })

  /* ---------------- store ---------------- */

  t('store saves, reloads and keeps a backup', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qwerty-test-'))
    const store = createStore(() => dir)
    assert.strictEqual(store.load().data, null)
    store.save({ version: 3, tasks: [{ id: 'a' }] })
    assert.strictEqual(store.load().data.tasks.length, 1)
    store.save({ version: 3, tasks: [] })
    assert.strictEqual(store.load().data.tasks.length, 0)
    assert.ok(fs.existsSync(path.join(dir, 'qwerty-data.json.bak')), 'backup written')
    assert.strictEqual(store.save('not an object').ok, false)
  })

  t('a theme and a semester round-trip through the store', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qwerty-test-'))
    const store = createStore(() => dir)
    const s = model.defaultState()
    const next = model.normalizeState({ ...s, settings: { ...s.settings, theme: 'terminal' }, profile: { ...s.profile, semester: 7 } })
    store.save(next)
    const back = model.normalizeState(store.load().data)
    assert.strictEqual(back.settings.theme, 'terminal')
    assert.strictEqual(back.profile.semester, 7)
  })

  /* Focus sessions: what a saved file means, and which day a session counts for. */
  t('a saved session with no start time keeps its own day, not today', () => {
    const today = model.todayKey ? model.todayKey() : null
    const state = model.normalizeState({
      sessions: [{ id: 'old', minutes: 45, endedAt: '2026-12-29T18:00:00' }]
    })
    const s = state.sessions[0]
    assert.strictEqual(s.startedAt, s.endedAt, 'start falls back to the session end')
    assert.ok(!s.startedAt.startsWith(new Date().toISOString().slice(0, 10)) || s.startedAt === '2026-12-29T18:00:00')
    const totals = model.focusTotals(state.sessions, '2026-12-29')
    assert.strictEqual(totals.today, 45, 'counted on the day it happened')
    assert.strictEqual(model.focusTotals(state.sessions, new Date().toISOString().slice(0, 10)).today >= 0, true)
  })

  t('a session that runs past midnight counts on the day it started', () => {
    const state = model.normalizeState({
      sessions: [{ id: 'late', minutes: 40, startedAt: '2026-12-30T23:40:00', endedAt: '2026-12-31T00:20:00' }]
    })
    assert.strictEqual(model.focusTotals(state.sessions, '2026-12-30').today, 40)
    assert.strictEqual(model.focusTotals(state.sessions, '2026-12-31').today, 0)
  })

  /* The floating widget: its default corner, and a dragged one that must stay on screen. */
  t('the widget default corner stays clear of the window buttons', () => {
    const { widgetBounds } = require('../electron/widgetpos.cjs')
    for (const [w, h] of [[1920, 1040], [1366, 728], [1024, 728], [2560, 1400]]) {
      const b = widgetBounds({ workArea: { x: 0, y: 0, width: w, height: h }, width: 236, height: 84 })
      assert.strictEqual(b.y, 60, 'top edge 10px below the 50px title bar on ' + w + 'x' + h)
      assert.ok(b.x + b.width <= w, 'inside the right edge on ' + w + 'x' + h)
      assert.ok(b.x >= 0 && b.y >= 0)
    }
  })

  t('a dragged widget position is clamped onto a smaller screen', () => {
    const { clampPoint } = require('../electron/widgetpos.cjs')
    const small = { x: 0, y: 0, width: 1024, height: 728 }
    const b = clampPoint({ workArea: small, width: 236, height: 84, x: 1674, y: 60 })
    assert.ok(b.x >= 0 && b.x + b.width <= small.width, 'x pulled inside: ' + b.x)
    assert.strictEqual(b.y, 60, 'a y that still fits is left alone')
    const gone = clampPoint({ workArea: small, width: 236, height: 84, x: 5000, y: 3000 })
    assert.ok(gone.x + gone.width <= small.width && gone.y + gone.height <= small.height, 'off-screen point comes back')
    const neg = clampPoint({ workArea: small, width: 236, height: 84, x: -400, y: -90 })
    assert.deepStrictEqual([neg.x, neg.y], [0, 0])
    const same = clampPoint({ workArea: small, width: 236, height: 84, x: 700, y: 400 })
    assert.deepStrictEqual([same.x, same.y], [700, 400], 'a point already inside is untouched')
  })

  t('a dragged widget position survives a save and a reload', () => {
    const state = model.normalizeState({ settings: { widgetPos: { x: 900.4, y: 120.6 } } })
    assert.deepStrictEqual(state.settings.widgetPos, { x: 900, y: 121 })
    const junk = model.normalizeState({ settings: { widgetPos: { x: 'nope' } } })
    assert.strictEqual(junk.settings.widgetPos, null, 'a broken point falls back to top right')
    const none = model.normalizeState({ settings: {} })
    assert.strictEqual(none.settings.widgetPos, null)
  })

  await require('./scorecard.cjs')({ t, assert })

  console.log('')
  console.log(fail ? `RESULT: ${fail} failed, ${pass} passed` : `RESULT: all ${pass} passed`)
  process.exit(fail ? 1 : 0)
})()
