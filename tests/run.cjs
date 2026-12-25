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

  t('eleven themes, unique ids, all tokens present', () => {
    assert.strictEqual(themes.THEMES.length, 11)
    const ids = themes.THEMES.map((x) => x.id)
    assert.strictEqual(new Set(ids).size, 11)
    const base = Object.keys(themes.THEMES[0].tokens)
    for (const th of themes.THEMES) {
      const missing = base.filter((k) => !(k in th.tokens))
      assert.strictEqual(missing.length, 0, `${th.id} missing ${missing.join(',')}`)
      assert.ok(['light', 'dark'].includes(th.scheme), `${th.id} scheme`)
      assert.ok(th.name && th.tagline, `${th.id} needs a name and a tagline`)
    }
  })

  t('default theme is the studio one', () => {
    assert.strictEqual(themes.DEFAULT_THEME, 'studio')
    assert.strictEqual(themes.themeById(undefined).id, 'studio')
    assert.strictEqual(themes.themeById('nope').id, 'studio')
  })

  t('every theme changes more than its accent', () => {
    const quiet = themes.themeById('quiet').tokens
    const structural = ['bg', 'ink-0', 'font-display', 'r', 'key-wall', 'shadow-pop', 'day-num', 'label-ls', 'body-lh', 'card-pad', 'rule', 'display-weight']
    for (const th of themes.THEMES.filter((x) => x.id !== 'quiet')) {
      const differing = structural.filter((k) => th.tokens[k] !== quiet[k])
      assert.ok(differing.length >= 4, `${th.id} only changes ${differing.join(',')}`)
    }
  })

  t('theme cycling wraps in both directions', () => {
    const ids = themes.THEMES.map((x) => x.id)
    assert.strictEqual(themes.nextThemeId(ids[ids.length - 1], 1), ids[0])
    assert.strictEqual(themes.nextThemeId(ids[0], -1), ids[ids.length - 1])
  })

  t('every theme is readable: ink on background contrast', () => {
    const rows = []
    for (const th of themes.THEMES) {
      const k = th.tokens
      const bg = k['bg']
      rows.push({
        id: th.id,
        ink0: Math.round(contrast(k['ink-0'], bg) * 10) / 10,
        ink: Math.round(contrast(k['ink'], bg) * 10) / 10,
        ink2: Math.round(contrast(k['ink-2'], bg) * 10) / 10,
        ink3: Math.round(contrast(k['ink-3'], bg) * 10) / 10
      })
    }
    for (const r of rows) {
      assert.ok(r.ink0 >= 7, `${r.id}: ink-0 ${r.ink0}`)
      assert.ok(r.ink >= 6, `${r.id}: ink ${r.ink}`)
      assert.ok(r.ink2 >= 4.5, `${r.id}: ink-2 ${r.ink2}`)
      assert.ok(r.ink3 >= 2.8, `${r.id}: ink-3 ${r.ink3}`)
    }
    console.log('     contrast ' + rows.map((r) => `${r.id} ${r.ink0}/${r.ink}/${r.ink2}/${r.ink3}`).join('  '))
  })

  t('accent is readable against its own ink', () => {
    for (const th of themes.THEMES) {
      const k = th.tokens
      const c = contrast(k['accent-ink'], k['accent'])
      assert.ok(c >= 3.2, `${th.id}: accent-ink on accent ${Math.round(c * 10) / 10}`)
    }
  })

  t('themeVars turns tokens into custom properties', () => {
    const vars = themes.themeVars(themes.themeById('paper'))
    assert.strictEqual(vars['--bg'], '#F6F1E6')
    assert.ok(vars['--font-display'].includes('Instrument Serif'))
  })

  /* ---------------- curriculum, subjects, semesters ---------------- */

  t('state normalisation survives junk', () => {
    const s = model.normalizeState({ tasks: [{ title: 'x', date: 'not-a-date' }, null, 5], settings: { clock: 'nope', theme: 'nope' }, sessions: [{ minutes: -3 }] })
    assert.strictEqual(s.tasks.length, 1)
    assert.strictEqual(s.settings.clock, '12')
    assert.strictEqual(s.settings.theme, 'studio')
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
    assert.strictEqual(s.settings.theme, 'studio', 'the theme default stays')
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

  await require('./scorecard.cjs')({ t, assert })

  console.log('')
  console.log(fail ? `RESULT: ${fail} failed, ${pass} passed` : `RESULT: all ${pass} passed`)
  process.exit(fail ? 1 : 0)
})()
