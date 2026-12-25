// ============================================================
// Reading a marks card out of a photo.
//
// OCR gives words with boxes. This turns those boxes into the table
// the card actually printed: one row per subject, per semester, with
// the SGPA/CGPA footer lines kept separate from the subjects.
//
// Nothing here is allowed to invent a value. Where a field cannot be
// read with confidence the row is flagged and left for the person to
// fix on the review screen. The parser's job is to be honest, not to
// look clever.
// ============================================================

export const GRADE_POINTS = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  P: 4,
  F: 0,
  AB: 0
}

export const GRADE_OPTIONS = ['O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F', 'AB']

// Words below this are treated as uncertain even if the shape looks right.
const LOW_CONF = 45

// Stray marks OCR leaves behind. A lone "-" or "|" is kept: in a subject name
// it is usually the part numeral, not noise.
const JUNK = /^[~=*_.:;,`'"^<>()[\]{}\\]+$/

function median(nums) {
  if (!nums.length) return 0
  const s = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

function cleanWord(raw) {
  return String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim()
}

function slim(words) {
  const out = []
  for (const w of Array.isArray(words) ? words : []) {
    const text = cleanWord(w && w.text)
    const bbox = (w && w.bbox) || {}
    if (!text || JUNK.test(text)) continue
    const x0 = Number(bbox.x0)
    const y0 = Number(bbox.y0)
    const x1 = Number(bbox.x1)
    const y1 = Number(bbox.y1)
    if (![x0, y0, x1, y1].every(Number.isFinite)) continue
    const conf = Number(w.confidence != null ? w.confidence : w.conf)
    out.push({ text, conf: Number.isFinite(conf) ? conf : 100, x0, y0, x1, y1 })
  }
  return out
}

// Words on one printed line, left to right.
export function buildLines(words) {
  const ws = slim(words)
  if (!ws.length) return { lines: [], height: 0 }
  const height = median(ws.map((w) => w.y1 - w.y0)) || 10
  const sorted = [...ws].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2 || a.x0 - b.x0)
  const lines = []
  for (const w of sorted) {
    const cy = (w.y0 + w.y1) / 2
    let line = null
    for (const l of lines) {
      if (Math.abs(l.cy - cy) <= height * 0.55) {
        line = l
        break
      }
    }
    if (!line) {
      line = { cy, words: [] }
      lines.push(line)
    }
    line.words.push(w)
    line.cy = line.words.reduce((a, x) => a + (x.y0 + x.y1) / 2, 0) / line.words.length
  }
  for (const l of lines) {
    l.words.sort((a, b) => a.x0 - b.x0)
    l.x0 = l.words[0].x0
    l.x1 = l.words[l.words.length - 1].x1
    l.text = l.words.map((w) => w.text).join(' ')
    l.conf = median(l.words.map((w) => w.conf))
  }
  lines.sort((a, b) => a.cy - b.cy)
  return { lines, height }
}

/* ---------------- column detection ---------------- */

const HEADER_KEYS = [
  { key: 'index', test: (t) => /^(#|NO|NO\.|SR|SR\.|SNO|S\.?NO\.?)$/i.test(t) },
  { key: 'code', test: (t) => /CODE/i.test(t) },
  { key: 'name', test: (t) => /(NAME|SUBJECT|TITLE|COURSE)/i.test(t) },
  { key: 'credits', test: (t) => /CREDIT/i.test(t) },
  { key: 'grade', test: (t) => /(GRADE|RESULT)/i.test(t) },
  { key: 'marks', test: (t) => /(MARK|SCORE|MAX|OBTAINED)/i.test(t) },
  { key: 'sem', test: (t) => /(SEM|SEMESTER|PERIOD|TERM)/i.test(t) }
]

function classifyHeaderGroup(text) {
  const t = text.trim()
  for (const h of HEADER_KEYS) {
    if (h.test(t)) return h.key
  }
  return null
}

// A header line is any line carrying at least a subject/name column plus one
// of credits, grade or marks. Those three are what make it a marks table.
function isHeaderLine(line) {
  const t = line.text.toUpperCase()
  const hasName = /SUBJECT|NAME|COURSE|TITLE/.test(t)
  const hasValue = /CREDIT|GRADE|MARK|SCORE/.test(t)
  return hasName && hasValue
}

// Header words sit close together inside one label ("Subject Code") and far
// apart between columns, so the smallest gaps set the scale and anything much
// wider than that is a column boundary.
export function columnsFromHeader(line) {
  const ws = line.words
  const gaps = []
  for (let i = 1; i < ws.length; i++) gaps.push(ws[i].x0 - ws[i - 1].x1)
  const positive = gaps.filter((g) => g > 0)
  const smallest = positive.length ? Math.min(...positive) : 8
  const split = Math.max(smallest * 3, 18)
  let groups = []
  let cur = [ws[0]]
  for (let i = 1; i < ws.length; i++) {
    const gap = ws[i].x0 - ws[i - 1].x1
    if (gap > split) {
      groups.push(cur)
      cur = [ws[i]]
    } else {
      cur.push(ws[i])
    }
  }
  groups.push(cur)
  // "SUBJECT" on its own followed by "CODE"/"NAME" is one label that got split.
  const merged = []
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    const text = g.map((w) => w.text).join(' ')
    const next = groups[i + 1]
    const nextText = next ? next.map((w) => w.text).join(' ') : ''
    if (/^(SUBJECT|SUBJECTS|COURSE)$/i.test(text) && /^(CODE|NAME|TITLE)$/i.test(nextText)) {
      merged.push([...g, ...next])
      i++
    } else {
      merged.push(g)
    }
  }
  const cols = []
  for (const g of merged) {
    const text = g.map((w) => w.text).join(' ')
    const key = classifyHeaderGroup(text)
    if (!key) continue
    cols.push({ key, x0: g[0].x0, x1: g[g.length - 1].x1, center: (g[0].x0 + g[g.length - 1].x1) / 2, label: text })
  }
  const seen = new Set()
  const unique = []
  for (const c of cols) {
    if (seen.has(c.key)) continue
    seen.add(c.key)
    unique.push(c)
  }
  unique.sort((a, b) => a.center - b.center)
  for (let i = 0; i < unique.length; i++) {
    unique[i].from = i === 0 ? -Infinity : (unique[i - 1].x1 + unique[i].x0) / 2
    unique[i].to = i === unique.length - 1 ? Infinity : (unique[i].x1 + unique[i + 1].x0) / 2
  }
  return unique
}

// A word belongs to the column its left edge starts in: a long subject name
// runs past the column's right edge, but it still starts inside it.
function columnFor(word, columns) {
  const left = columns.find((x) => word.x0 >= x.from && word.x0 < x.to)
  if (left) return left
  const center = (word.x0 + word.x1) / 2
  const byCenter = columns.find((x) => center >= x.from && center < x.to)
  if (byCenter) return byCenter
  let best = null
  let bestGap = Infinity
  for (const x of columns) {
    const gap = word.x0 < x.from ? x.from - word.x0 : word.x0 - x.to
    if (gap < bestGap) {
      bestGap = gap
      best = x
    }
  }
  return bestGap <= 60 ? best : null
}

// Columns that only ever hold a number, and the grade column that only holds a
// short symbol. A long word sitting in one of them is a subject name running
// past its own column, so it goes back to the name instead of being dropped or
// read as a number.
const NUMERIC_COLS = new Set(['index', 'credits', 'marks'])

function cellsForLine(line, columns) {
  const cells = {}
  const extra = []
  for (const w of line.words) {
    const col = columnFor(w, columns)
    if (!col) {
      extra.push(w)
      continue
    }
    if (!cells[col.key]) cells[col.key] = { words: [], text: '' }
    cells[col.key].words.push(w)
  }
  const strays = []
  for (const key of Object.keys(cells)) {
    if (key === 'name') continue
    if (!NUMERIC_COLS.has(key) && key !== 'grade') continue
    const keep = []
    for (const w of cells[key].words) {
      const fits = NUMERIC_COLS.has(key) ? /^[\d.,]+$/.test(w.text) : w.text.length <= 3
      if (fits) keep.push(w)
      else strays.push(w)
    }
    cells[key].words = keep
  }
  if (strays.length) {
    if (!cells.name) cells.name = { words: [], text: '' }
    cells.name.words = [...cells.name.words, ...strays].sort((a, b) => a.x0 - b.x0)
  }
  for (const key of Object.keys(cells)) {
    if (!cells[key].words.length) {
      delete cells[key]
      continue
    }
    cells[key].text = cells[key].words.map((w) => w.text).join(' ').trim()
    cells[key].conf = median(cells[key].words.map((w) => w.conf))
  }
  return { cells, extra }
}

/* ---------------- field repair ---------------- */

// Subject codes on Indian marks cards are two digits, a department prefix and
// a serial: 24APS0102. OCR confuses O/0 and I/1 constantly, so a shape that is
// one character off gets the obvious swap tried before anything is flagged.
export function repairCode(raw) {
  const text = cleanWord(raw).replace(/[\s._-]+/g, '').toUpperCase()
  if (!text) return { value: null, flag: 'no code' }
  if (/^\d{2}[A-Z]{2,4}\d{3,4}$/.test(text)) return { value: text, flag: null }
  const chars = text.split('')
  const digit = (ch) => (ch === 'O' || ch === 'Q' || ch === 'D' ? '0' : ch === 'I' || ch === 'L' ? '1' : ch)
  const letter = (ch) => (ch === '0' ? 'O' : ch === '1' ? 'I' : ch === '5' ? 'S' : ch)
  const guess = chars.map((ch, i) => (i < 2 || i >= chars.length - 4 ? digit(ch) : letter(ch))).join('')
  if (/^\d{2}[A-Z]{2,4}\d{3,4}$/.test(guess)) return { value: guess, flag: null, repaired: true }
  return { value: text, flag: 'code looks wrong' }
}

export function repairGrade(raw) {
  const text = cleanWord(raw).toUpperCase().replace(/[^A-Z0-9+]/g, '')
  if (!text) return { value: null, flag: 'no grade' }
  const direct = {
    O: 'O',
    0: 'O',
    Q: 'O',
    D: 'O',
    'A+': 'A+',
    AT: 'A+',
    'A7': 'A+',
    'A4': 'A+',
    A: 'A',
    'B+': 'B+',
    BT: 'B+',
    'B7': 'B+',
    B: 'B',
    'B-': 'B',
    C: 'C',
    'C+': 'C',
    P: 'P',
    F: 'F',
    AB: 'AB'
  }
  if (direct[text]) return { value: direct[text], flag: null, repaired: direct[text] !== text }
  // One character of noise around a known grade, e.g. "B|" already stripped.
  for (const g of GRADE_OPTIONS) {
    if (text.startsWith(g) || text.endsWith(g)) return { value: g, flag: 'grade read as "' + cleanWord(raw) + '"' }
  }
  return { value: null, flag: 'grade not recognised: ' + cleanWord(raw) }
}

export function repairCredits(raw) {
  const text = cleanWord(raw).replace(/,/g, '.').replace(/[^0-9.]/g, '')
  if (!text) return { value: null, flag: 'no credits' }
  const n = Number(text)
  if (!Number.isFinite(n) || n < 0 || n > 30) return { value: null, flag: 'credits not recognised: ' + cleanWord(raw) }
  return { value: Math.round(n * 100) / 100, flag: null }
}

function romanToInt(s) {
  const map = { I: 1, V: 5, X: 10 }
  const t = String(s).toUpperCase()
  if (!/^[IVX]+$/.test(t)) return null
  let total = 0
  for (let i = 0; i < t.length; i++) {
    const cur = map[t[i]]
    const next = map[t[i + 1]] || 0
    total += cur < next ? -cur : cur
  }
  return total || null
}

export function readSemester(raw) {
  const t = cleanWord(raw).toUpperCase()
  if (!t) return null
  const m = t.match(/(\d{1,2})\s*(?:ST|ND|RD|TH)?\s*[-–]?\s*(?:SEM|SEMESTER|TERM)?/)
  if (m) {
    const n = Number(m[1])
    if (n >= 1 && n <= 12) return n
  }
  const roman = t.match(/(?:SEM(?:ESTER)?\s*)?([IVX]+)\b/)
  if (roman) {
    const n = romanToInt(roman[1])
    if (n && n >= 1 && n <= 12) return n
  }
  const any = t.match(/\b(\d{1,2})\b/)
  if (any) {
    const n = Number(any[1])
    if (n >= 1 && n <= 12) return n
  }
  return null
}

function cleanName(raw) {
  let t = cleanWord(raw)
  t = t.replace(/(\s*)[-–]\s*[|!1Il]+\s*$/g, (m, sp) => (sp ? ' - I' : '-I')) // "ENGINEERING - |" -> "ENGINEERING - I"
  t = t.replace(/\|/g, 'I')
  t = t.replace(/\s+/g, ' ').trim()
  t = t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9)]+$/g, '')
  // A name that ends on a bare dash lost its part numeral in the scan.
  if (/-$/.test(t)) t = t + ' I'
  return t
}

/* ---------------- when the layout is not recognised ---------------- */

// No header means no columns, but a row still tends to look like a row: a code,
// a grade, a credit value and a period. This reads each line on its own and
// marks everything it produces for review, because nothing here is confirmed by
// the table's own structure.
function parseLooseLines(lines) {
  const rows = []
  const footers = []
  const unparsed = []
  let currentSem = null
  for (const line of lines) {
    const text = line.text
    if (/SGPA|CGPA/i.test(text)) {
      const sgpa = text.match(/SGPA\s*[:.]?\s*(\d{1,2}[.,]\d{1,2})/i)
      const cgpa = text.match(/CGPA\s*[:.]?\s*(\d{1,2}[.,]\d{1,2})/i)
      footers.push({ sem: currentSem, sgpa: sgpa ? Number(sgpa[1].replace(',', '.')) : null, cgpa: cgpa ? Number(cgpa[1].replace(',', '.')) : null })
      continue
    }
    if (/SUBJECT|CREDITS?|GRADE|MARKS?|SEMESTER/i.test(text) && !/\d{2}[A-Z]{2,4}\d{3,4}/i.test(text)) continue
    const tokens = text.split(/\s+/)
    let code = null
    let grade = null
    let credits = null
    let sem = null
    const rest = []
    for (const tok of tokens) {
      const bare = tok.replace(/[^A-Za-z0-9+.,]/g, '')
      if (!bare) continue
      if (!code && /^\d{2}[A-Z0-9]{4,8}$/i.test(bare)) {
        const fixed = repairCode(bare)
        code = fixed.value
        continue
      }
      if (!credits && /^\d{1,2}[.,]\d{1,2}$/.test(bare)) {
        credits = Number(bare.replace(',', '.'))
        continue
      }
      if (!grade && /^(O|0|A\+|A|B\+|B|C|P|F|AB|AT)$/i.test(bare) && bare.length <= 2) {
        const g = repairGrade(bare)
        if (g.value) {
          grade = g.value
          continue
        }
      }
      const semTok = bare.match(/^(\d{1,2})(SEM|S)?$/i)
      if (!sem && semTok && (semTok[2] || /SEM/i.test(text))) {
        sem = Number(semTok[1])
        continue
      }
      if (/^SEM$/i.test(bare)) continue
      if (/^\d{1,2}$/.test(bare) && rest.length === 0) continue // row number
      rest.push(tok)
    }
    const name = cleanName(rest.join(' '))
    if (!name || name.replace(/[^A-Za-z]/g, '').length < 3) {
      unparsed.push({ text, conf: Math.round(line.conf) })
      continue
    }
    const flags = ['layout not recognised, check every field']
    if (!code) flags.push('no code')
    if (!grade) flags.push('no grade')
    if (credits == null) flags.push('no credits')
    if (sem == null && currentSem == null) flags.push('semester not readable')
    const rowSem = sem || currentSem
    if (sem) currentSem = sem
    rows.push({
      index: null,
      code,
      name,
      credits,
      grade,
      sem: rowSem,
      confidence: Math.round(line.conf),
      flags,
      raw: text
    })
  }
  return { rows, footers, unparsed }
}

/* ---------------- the parse ---------------- */

// words: [{ text, confidence, bbox:{x0,y0,x1,y1} }]
// Returns rows, per-semester footers and every line that could not be read, so
// the review screen can show all three.
export function parseScorecard(words) {
  const { lines, height } = buildLines(words)
  const result = {
    rows: [],
    semesters: [],
    unparsed: [],
    columns: [],
    lines: lines.length,
    warnings: []
  }
  if (!lines.length) {
    result.warnings.push('No text found in that image.')
    return result
  }

  let columns = []
  const headerIndexes = []
  const mergedHeader = (a, b) => {
    const words = [...a.words, ...b.words].sort((x, y) => x.x0 - y.x0)
    return {
      words,
      cy: (a.cy + b.cy) / 2,
      x0: words[0].x0,
      x1: words[words.length - 1].x1,
      text: words.map((w) => w.text).join(' '),
      conf: median(words.map((w) => w.conf))
    }
  }
  for (let i = 0; i < lines.length; i++) {
    let header = isHeaderLine(lines[i]) ? lines[i] : null
    let span = 1
    // A tilted page can split the header into two lines as well.
    if (!header && i + 1 < lines.length && lines[i + 1].cy - lines[i].cy < height * 2.4) {
      const together = mergedHeader(lines[i], lines[i + 1])
      if (isHeaderLine(together)) {
        header = together
        span = 2
      }
    }
    if (!header) continue
    const cols = columnsFromHeader(header)
    if (cols.length < 2) continue
    if (!columns.length) {
      columns = cols
      result.columns = cols.map((c) => ({ key: c.key, label: c.label }))
    }
    for (let k = 0; k < span; k++) headerIndexes.push(i + k)
  }
  if (!columns.length) {
    result.warnings.push('No table header found. These rows were read line by line, so check every field.')
    const loose = parseLooseLines(lines)
    result.rows = loose.rows
    result.semesters = mergeFooters(loose.footers, result.rows)
    result.unparsed = loose.unparsed
    return result
  }

  const has = (key) => columns.some((c) => c.key === key)
  let current = null
  let currentSem = null

  const pushRow = (cells, line) => {
    const code = cells.code ? repairCode(cells.code.text) : { value: null, flag: has('code') ? 'no code' : null }
    const name = cleanName(cells.name ? cells.name.text : '')
    const credits = cells.credits ? repairCredits(cells.credits.text) : { value: null, flag: has('credits') ? 'no credits' : null }
    const grade = cells.grade ? repairGrade(cells.grade.text) : { value: null, flag: has('grade') ? 'no grade' : null }
    const semRead = cells.sem ? readSemester(cells.sem.text) : null
    const sem = semRead || currentSem || null
    const flags = []
    if (code.flag) flags.push(code.flag)
    if (!name) flags.push('no subject name')
    if (credits.flag) flags.push(credits.flag)
    if (grade.flag) flags.push(grade.flag)
    if (!sem) flags.push('semester not readable')
    const conf = Math.min(
      ...[cells.code, cells.name, cells.credits, cells.grade, cells.sem].filter(Boolean).map((c) => c.conf)
    )
    if (Number.isFinite(conf) && conf < LOW_CONF) flags.push('low scan confidence')
    const row = {
      index: cells.index && /^\d{1,3}$/.test(cells.index.text) ? Number(cells.index.text) : null,
      code: code.value,
      name,
      credits: credits.value,
      grade: grade.value,
      sem,
      confidence: Number.isFinite(conf) ? Math.round(conf) : null,
      flags,
      raw: line.text
    }
    if (semRead) currentSem = semRead
    current = row
    result.rows.push(row)
  }

  for (let i = 0; i < lines.length; i++) {
    if (headerIndexes.includes(i)) continue
    const line = lines[i]
    if (line.cy < lines[headerIndexes[0]].cy - height * 0.2) continue // above the table: names, titles
    const { cells, extra } = cellsForLine(line, columns)

    // SGPA / CGPA footer rows belong to the semester above them.
    if (/SGPA|CGPA/i.test(line.text)) {
      const sgpa = line.text.match(/SGPA\s*[:.]?\s*(\d{1,2}[.,]\d{1,2})/i)
      const cgpa = line.text.match(/CGPA\s*[:.]?\s*(\d{1,2}[.,]\d{1,2})/i)
      const entry = {
        sem: currentSem,
        sgpa: sgpa ? Number(sgpa[1].replace(',', '.')) : null,
        cgpa: cgpa ? Number(cgpa[1].replace(',', '.')) : null
      }
      if (entry.sgpa !== null || entry.cgpa !== null) result.semesters.push(entry)
      continue
    }

    const hasIndex = cells.index && /^\d{1,3}$/.test(cells.index.text)
    const codeText = cells.code ? cells.code.text : ''
    const nameText = cells.name ? cells.name.text : ''
    const valueText = [cells.credits, cells.grade, cells.marks, cells.sem].filter(Boolean).map((c) => c.text).join(' ')
    const looksLikeRow = hasIndex || /\d{2}[A-Z]{2,4}\d{3,4}/i.test(codeText.replace(/\s+/g, ''))

    if (looksLikeRow) {
      pushRow(cells, line)
      continue
    }

    // A page that is a degree or two off square splits one printed row into two
    // lines: the name on the left, the numbers on the right. A line with values
    // and no name belongs to the row above it when that row is still missing
    // exactly those values.
    if (current && !nameText.trim() && valueText.trim() && (current.credits == null || current.grade == null || current.sem == null)) {
      let filled = false
      if (cells.credits && current.credits == null) {
        const c = repairCredits(cells.credits.text)
        if (c.value != null) {
          current.credits = c.value
          filled = true
        }
      }
      if (cells.grade && !current.grade) {
        const g = repairGrade(cells.grade.text)
        if (g.value) {
          current.grade = g.value
          filled = true
        }
      }
      if (cells.sem && current.sem == null) {
        const s = readSemester(cells.sem.text)
        if (s) {
          current.sem = s
          currentSem = s
          filled = true
        }
      }
      if (filled) {
        current.flags = current.flags.filter((f) => !/^(no credits|no grade|semester not readable)$/.test(f))
        current.raw = `${current.raw} ${line.text}`.trim()
        continue
      }
    }

    // A subject name that wrapped onto a second line has no index and nothing
    // in the numeric columns; it belongs to the row above it.
    if (current && nameText && !valueText.trim() && nameText.replace(/[^A-Za-z]/g, '').length > 2) {
      const joined = cleanName(`${current.name} ${nameText}`)
      current.name = joined
      current.raw = `${current.raw} ${line.text}`.trim()
      continue
    }

    if (current && valueText.trim() && nameText.trim()) {
      // Numbers but no index: still a subject, just missing its row number.
      pushRow(cells, line)
      if (current && !current.flags.includes('row number missing')) current.flags.push('row number missing')
      continue
    }

    if (line.text.replace(/[^A-Za-z0-9]/g, '').length > 2) {
      result.unparsed.push({ text: line.text, conf: Math.round(line.conf) })
    } else if (extra.length) {
      result.unparsed.push({ text: line.text, conf: Math.round(line.conf) })
    }
  }

  // Codes on one card share a shape. A row whose code is longer or shorter than
  // the rest was probably read wrong, so it gets looked at rather than trusted.
  const lens = result.rows.map((r) => (r.code ? r.code.length : 0)).filter((n) => n > 0)
  if (lens.length >= 3) {
    const counts = new Map()
    for (const n of lens) counts.set(n, (counts.get(n) || 0) + 1)
    const modal = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
    for (const r of result.rows) {
      if (r.code && r.code.length !== modal && !r.flags.includes('code looks wrong')) r.flags.push('check the code')
    }
  }

  // Fill a semester for rows that came before any readable period column.
  if (result.rows.length && result.rows.some((r) => !r.sem)) {
    const known = result.rows.filter((r) => r.sem).map((r) => r.sem)
    if (known.length) {
      for (const r of result.rows) if (!r.sem) r.sem = known[0]
    }
  }

  result.semesters = mergeFooters(result.semesters, result.rows)
  return result
}

// One footer per semester, and the SGPA the rows themselves add up to.
function mergeFooters(footers, rows) {
  const bySem = new Map()
  for (const f of footers) {
    if (f.sem == null) continue
    const prev = bySem.get(f.sem) || { sem: f.sem, sgpa: null, cgpa: null }
    bySem.set(f.sem, { sem: f.sem, sgpa: f.sgpa != null ? f.sgpa : prev.sgpa, cgpa: f.cgpa != null ? f.cgpa : prev.cgpa })
  }
  const out = []
  for (const [sem, f] of [...bySem.entries()].sort((a, b) => a[0] - b[0])) {
    const mine = rows.filter((r) => r.sem === sem)
    const scored = mine.filter((r) => Number.isFinite(r.credits) && r.grade && GRADE_POINTS[r.grade] != null && r.credits > 0)
    const credits = scored.reduce((a, r) => a + r.credits, 0)
    const computed = credits ? Math.round((scored.reduce((a, r) => a + r.credits * GRADE_POINTS[r.grade], 0) / credits) * 100) / 100 : null
    const diff = f.sgpa != null && computed != null ? Math.round(Math.abs(f.sgpa - computed) * 100) / 100 : null
    out.push({
      sem,
      sgpa: f.sgpa,
      cgpa: f.cgpa,
      computed,
      credits,
      rows: mine.length,
      // A gap here usually means a row was missed, which is worth showing.
      mismatch: diff != null && diff > 0.03 ? diff : null
    })
  }
  return out
}

/* ---------------- what the review screen shows ---------------- */

export function summarizeScan(parsed) {
  const rows = parsed.rows || []
  const flagged = rows.filter((r) => r.flags && r.flags.length)
  const sems = [...new Set(rows.map((r) => r.sem).filter((n) => n != null))].sort((a, b) => a - b)
  return {
    rows: rows.length,
    flagged: flagged.length,
    semesters: sems,
    unparsed: (parsed.unparsed || []).length,
    mismatch: (parsed.semesters || []).filter((s) => s.mismatch)
  }
}

/* ---------------- saving ---------------- */

export function normalizeCourse(raw) {
  if (!raw || typeof raw !== 'object') return null
  const name = cleanName(raw.name || '')
  if (!name) return null
  const sem = Number(raw.sem)
  const credits = Number(raw.credits)
  const grade = raw.grade ? String(raw.grade).toUpperCase().slice(0, 3) : null
  return {
    code: raw.code ? String(raw.code).toUpperCase().slice(0, 16) : null,
    name: name.slice(0, 80),
    credits: Number.isFinite(credits) ? Math.max(0, Math.min(30, credits)) : null,
    grade: grade && GRADE_POINTS[grade] != null ? grade : null,
    sem: Number.isFinite(sem) && sem >= 1 && sem <= 12 ? sem : null
  }
}

// Put the confirmed rows into the results the app already uses: one SGPA entry
// per semester (printed value when the card had one) plus the subjects behind
// it. Other semesters already on file are left alone.
export function mergeScanResults(results, rows, parsedSemesters = []) {
  const base = results && typeof results === 'object' ? results : {}
  const courses = Array.isArray(base.courses) ? base.courses.map(normalizeCourse).filter(Boolean) : []
  const semesters = Array.isArray(base.semesters) ? base.semesters.map((s) => ({ ...s })) : []

  const clean = (Array.isArray(rows) ? rows : []).map(normalizeCourse).filter((r) => r && r.sem != null && r.name)
  const touched = [...new Set(clean.map((r) => r.sem))].sort((a, b) => a - b)

  const kept = courses.filter((c) => !touched.includes(c.sem))
  const nextCourses = [...kept, ...clean]

  const footers = new Map((parsedSemesters || []).map((s) => [s.sem, s]))
  for (const sem of touched) {
    const mine = clean.filter((r) => r.sem === sem)
    const scored = mine.filter((r) => Number.isFinite(r.credits) && r.grade && r.credits > 0)
    const credits = scored.reduce((a, r) => a + r.credits, 0)
    const computed = credits ? Math.round((scored.reduce((a, r) => a + r.credits * GRADE_POINTS[r.grade], 0) / credits) * 100) / 100 : null
    const footer = footers.get(sem)
    const sgpa = footer && footer.sgpa != null ? footer.sgpa : computed
    if (sgpa == null) continue
    const entry = { label: `Sem ${sem}`, sem, sgpa }
    const at = semesters.findIndex((s) => Number(s.sem) === sem || String(s.label || '').trim().toLowerCase() === `sem ${sem}`)
    if (at >= 0) semesters[at] = entry
    else semesters.push(entry)
  }
  semesters.sort((a, b) => (Number(a.sem) || 0) - (Number(b.sem) || 0))

  return {
    results: { ...base, semesters, courses: nextCourses },
    semesters: touched,
    courses: clean.length
  }
}

// What the saved scan looks like in the app: subjects grouped by semester.
export function coursesBySemester(courses) {
  const out = new Map()
  for (const c of (Array.isArray(courses) ? courses : []).map(normalizeCourse).filter(Boolean)) {
    if (c.sem == null) continue
    if (!out.has(c.sem)) out.set(c.sem, [])
    out.get(c.sem).push(c)
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0])
}
