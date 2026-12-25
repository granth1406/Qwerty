'use strict'
// The scorecard scan, tested on the words real OCR produced from the reference
// card (tests/fixtures/scorecard-words.json), so a change to the parser that
// breaks a real card fails here rather than in the app.
const fs = require('fs')
const path = require('path')

module.exports = async function scorecardTests({ t, assert }) {
  const scorecard = await import('../src/lib/scorecard.mjs')
  const preprocess = await import('../src/lib/preprocess.mjs')
  const academics = await import('../src/lib/academics.mjs')
  const words = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'scorecard-words.json'), 'utf8'))

  t('reads every subject row out of the scanned card', () => {
    const p = scorecard.parseScorecard(words)
    assert.strictEqual(p.rows.length, 31, 'expected 31 subject rows')
    assert.strictEqual(p.semesters.length, 5, 'expected five semester footers')
    assert.deepStrictEqual(p.semesters.map((s) => s.sem), [1, 2, 3, 4, 5])
  })

  t('keeps SGPA footers out of the subject rows', () => {
    const p = scorecard.parseScorecard(words)
    assert.ok(!p.rows.some((r) => /SGPA|CGPA/i.test(r.name)), 'no footer became a subject')
    assert.ok(p.rows.every((r) => r.grade !== null || r.flags.length), 'a missing grade is flagged')
  })

  t('reads codes, credits, grades and semesters off the card', () => {
    const p = scorecard.parseScorecard(words)
    const first = p.rows[0]
    assert.strictEqual(first.code, '24APS0102')
    assert.strictEqual(first.credits, 4)
    assert.strictEqual(first.grade, 'B+')
    assert.strictEqual(first.sem, 1)
    const sem4 = p.rows.find((r) => r.code === '24CSE0212')
    assert.strictEqual(sem4.sem, 4)
    assert.strictEqual(sem4.credits, 5)
    assert.strictEqual(sem4.grade, 'A+')
  })

  t('turns a printed O back into a grade', () => {
    const p = scorecard.parseScorecard(words)
    const design = p.rows.find((r) => r.code === '24MOC0115')
    assert.ok(design, 'the row is there')
    assert.strictEqual(design.grade, 'O', 'an O read as 0 is repaired, not dropped')
  })

  t('flags a row it could not read instead of guessing', () => {
    const p = scorecard.parseScorecard(words)
    const odd = p.rows.find((r) => /DEEPSEEK/.test(r.name))
    assert.ok(odd, 'the messy row is still shown')
    assert.ok(odd.flags.length > 0, 'and it is flagged')
  })

  t('semester SGPA adds up from the rows that were read', () => {
    const p = scorecard.parseScorecard(words)
    const sem3 = p.semesters.find((s) => s.sem === 3)
    assert.strictEqual(sem3.sgpa, 9.6)
    assert.strictEqual(sem3.computed, 9.59)
    assert.strictEqual(sem3.mismatch, null)
  })

  t('saves scanned rows into the existing results model', () => {
    const p = scorecard.parseScorecard(words)
    const before = { semesters: [{ label: 'Sem 1', sem: 1, sgpa: 8.4 }], subjects: [], courses: [] }
    const rows = p.rows.filter((r) => r.sem && r.name)
    const merged = scorecard.mergeScanResults(before, rows, p.semesters)
    assert.strictEqual(merged.courses, 31)
    assert.deepStrictEqual(merged.semesters, [1, 2, 3, 4, 5])
    const sems = merged.results.semesters
    assert.strictEqual(sems.find((s) => s.sem === 1).sgpa, 8.56, 'printed SGPA wins over the old value')
    assert.strictEqual(sems.find((s) => s.sem === 4).sgpa, 9.38)
    assert.strictEqual(merged.results.courses.filter((c) => c.sem === 1).length, 6)
    // The maths the app already used keeps working on the merged results.
    const avg = academics.historyAverage(merged.results)
    assert.ok(avg && avg.count === 5)
  })

  t('a rescan of one semester leaves the others alone', () => {
    const first = scorecard.mergeScanResults({ semesters: [], subjects: [], courses: [] }, [
      { code: 'A1', name: 'One', credits: 4, grade: 'O', sem: 1 },
      { code: 'B1', name: 'Two', credits: 3, grade: 'A', sem: 2 }
    ], [])
    const again = scorecard.mergeScanResults(first.results, [{ code: 'B2', name: 'Three', credits: 2, grade: 'B+', sem: 2 }], [])
    assert.strictEqual(again.results.courses.filter((c) => c.sem === 1).length, 1, 'semester 1 kept')
    assert.strictEqual(again.results.courses.filter((c) => c.sem === 2).length, 1, 'semester 2 replaced')
    assert.strictEqual(again.results.courses.find((c) => c.sem === 2).name, 'Three')
  })

  t('unknown layouts fall back to reading each line, still flagged', () => {
    const loose = scorecard.parseScorecard([
      { text: 'MARKS', confidence: 90, bbox: { x0: 10, y0: 10, x1: 60, y1: 22 } },
      { text: '24CSE0101', confidence: 92, bbox: { x0: 10, y0: 40, x1: 90, y1: 52 } },
      { text: 'OPERATING SYSTEM', confidence: 90, bbox: { x0: 110, y0: 40, x1: 240, y1: 52 } },
      { text: '3.00', confidence: 90, bbox: { x0: 300, y0: 40, x1: 330, y1: 52 } },
      { text: 'A', confidence: 90, bbox: { x0: 360, y0: 40, x1: 370, y1: 52 } },
      { text: '3 SEM', confidence: 90, bbox: { x0: 420, y0: 40, x1: 460, y1: 52 } }
    ])
    assert.strictEqual(loose.rows.length, 1)
    assert.strictEqual(loose.rows[0].code, '24CSE0101')
    assert.strictEqual(loose.rows[0].credits, 3)
    assert.strictEqual(loose.rows[0].grade, 'A')
    assert.strictEqual(loose.rows[0].sem, 3)
    assert.ok(loose.rows[0].flags.includes('layout not recognised, check every field'))
  })

  t('skew detection measures a turned page', () => {
    const make = (slope) => {
      const w = 300
      const h = 200
      const g = new Uint8Array(w * h).fill(245)
      for (let y = 20; y < h; y += 20) {
        for (let x = 0; x < w; x++) {
          const row = Math.round(y + x * slope)
          if (row >= 0 && row < h) g[row * w + x] = 20
        }
      }
      return g
    }
    const flat = preprocess.skewAngle(make(0), 300, 200)
    const sloped = preprocess.skewAngle(make(Math.tan((1 * Math.PI) / 180)), 300, 200)
    assert.ok(Math.abs(flat) <= 0.25, `flat page reads ${flat}`)
    // Lines built with y + x*slope rise to the right, so the correcting angle is
    // negative and has to be about the slope that was built in.
    assert.ok(sloped <= -0.75 && sloped >= -1.25, `1 degree page reads ${sloped}`)
  })
}
