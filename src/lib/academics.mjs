// ============================================================
// Who the app is for: school or college, the class or degree,
// what exam they are actually preparing for, and the arithmetic
// behind "what do I need to hit my target".
//
// Nothing here guesses a result. Past marks are only ever what
// the person typed, and every projection says it is arithmetic,
// not a prediction.
// ============================================================

export const LEVELS = [
  { id: 'school', label: 'School' },
  { id: 'college', label: 'College' }
]

export const SCHOOL_CLASSES = ['9', '10', '11', '12']
export const BOARDS = ['CBSE', 'ICSE', 'State board', 'IB', 'IGCSE', 'Other']
export const DEGREES = ['B.E. CSE', 'B.Tech', 'B.Sc', 'B.Com', 'BBA', 'B.A.', 'Other']
export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8]

export const EXAM_TYPES = [
  { id: 'semester', label: 'Semester exam', hint: 'One exam per subject, on its own date' },
  { id: 'board', label: 'Board exam', hint: 'One exam per subject, on its own date' },
  { id: 'entrance', label: 'Entrance exam', hint: 'One target exam, subjects underneath it' },
  { id: 'certification', label: 'Certification', hint: 'One target exam with a date range' }
]

export const ENTRANCE_EXAMS = ['JEE Main', 'JEE Advanced', 'NEET', 'CUET', 'GATE', 'CAT', 'Other']

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

// Nothing about a person is pre-filled: no name, no course, no target, no
// semester. Every field starts blank and setup fills it in.
export function defaultProfile() {
  return {
    name: '',
    level: '',
    schoolClass: '',
    board: '',
    degree: '',
    semester: 1,
    targetKind: 'cgpa',
    targetValue: 0,
    setupDone: false
  }
}

// Skipping setup still has to land on a working app, so it fills the same
// fields with the common case: a college student on a CSE degree, mid-course,
// aiming at a 9 CGPA. Everything here is editable in Settings afterwards.
export const SKIP_DEFAULTS = {
  level: 'college',
  degree: 'B.E. CSE',
  semester: 5,
  targetKind: 'cgpa',
  targetValue: 9
}

export function skippedProfile(base) {
  const start = normalizeProfile(base)
  return { ...start, ...SKIP_DEFAULTS, setupDone: true }
}

export function normalizeProfile(raw) {
  const base = defaultProfile()
  const p = raw && typeof raw === 'object' ? raw : {}
  const level = p.level === 'school' || p.level === 'college' ? p.level : base.level
  const sem = Number(p.semester)
  return {
    name: typeof p.name === 'string' ? p.name.slice(0, 40) : base.name,
    level,
    schoolClass: SCHOOL_CLASSES.includes(String(p.schoolClass)) ? String(p.schoolClass) : base.schoolClass,
    board: typeof p.board === 'string' ? p.board.slice(0, 40) : base.board,
    degree: typeof p.degree === 'string' ? p.degree.slice(0, 40) : base.degree,
    semester: SEMESTERS.includes(sem) ? sem : base.semester,
    targetKind: p.targetKind === 'percentage' ? 'percentage' : 'cgpa',
    targetValue: Number.isFinite(Number(p.targetValue)) ? Math.max(0, Math.min(100, Number(p.targetValue))) : base.targetValue,
    setupDone: Boolean(p.setupDone)
  }
}

export function normalizeTargetExam(raw) {
  const e = raw && typeof raw === 'object' ? raw : {}
  const type = EXAM_TYPES.some((t) => t.id === e.type) ? e.type : 'semester'
  return {
    type,
    name: typeof e.name === 'string' ? e.name.slice(0, 60) : '',
    date: DATE_RE.test(String(e.date)) ? e.date : null,
    endDate: DATE_RE.test(String(e.endDate)) ? e.endDate : null
  }
}

// Past results. College: SGPA per semester. School: marks per subject.
export function normalizeResults(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const semesters = Array.isArray(r.semesters)
    ? r.semesters
        .filter((x) => x && Number.isFinite(Number(x.sgpa)))
        .map((x) => ({
          label: typeof x.label === 'string' && x.label ? x.label.slice(0, 20) : `Sem ${Number(x.sem) || ''}`.trim(),
          sem: Number.isFinite(Number(x.sem)) ? Number(x.sem) : null,
          sgpa: Math.max(0, Math.min(10, Number(x.sgpa)))
        }))
        .slice(0, 12)
    : []
  const subjects = Array.isArray(r.subjects)
    ? r.subjects
        .filter((x) => x && x.name)
        .map((x) => ({
          name: String(x.name).slice(0, 40),
          marks: Number.isFinite(Number(x.marks)) ? Math.max(0, Number(x.marks)) : null,
          outOf: Number.isFinite(Number(x.outOf)) && Number(x.outOf) > 0 ? Number(x.outOf) : 100
        }))
        .slice(0, 30)
    : []
  // Subjects read off a scorecard photo. The SGPA maths above only ever uses
  // `semesters`; these rows are the detail behind those numbers, kept so a
  // scan can be looked at and corrected rather than trusted blindly.
  const courses = Array.isArray(r.courses)
    ? r.courses
        .map((c) => {
          if (!c || !c.name) return null
          const sem = Number(c.sem)
          const credits = Number(c.credits)
          const grade = c.grade ? String(c.grade).toUpperCase().slice(0, 3) : null
          return {
            code: c.code ? String(c.code).toUpperCase().slice(0, 16) : null,
            name: String(c.name).slice(0, 80),
            credits: Number.isFinite(credits) ? Math.max(0, Math.min(30, credits)) : null,
            grade: grade && ['O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F', 'AB'].includes(grade) ? grade : null,
            sem: Number.isFinite(sem) && sem >= 1 && sem <= 12 ? sem : null
          }
        })
        .filter(Boolean)
        .slice(0, 200)
    : []
  return { semesters, subjects, courses }
}

/* ---------------- curriculum: one subject list per semester ---------------- */

export function normalizeCurriculum(raw, legacySubjects, seedSemester = 1) {
  const out = {}
  for (const n of SEMESTERS) out[String(n)] = { subjects: [], sgpa: null }
  if (raw && typeof raw === 'object') {
    for (const n of SEMESTERS) {
      const rec = raw[String(n)]
      if (!rec || typeof rec !== 'object') continue
      out[String(n)] = {
        subjects: Array.isArray(rec.subjects) ? rec.subjects : [],
        sgpa: Number.isFinite(Number(rec.sgpa)) ? Math.max(0, Math.min(10, Number(rec.sgpa))) : null
      }
    }
  }
  // v2 had one flat subject list: it belongs to the semester it was written for.
  if (Array.isArray(legacySubjects) && legacySubjects.length && !out[String(seedSemester)].subjects.length) {
    out[String(seedSemester)].subjects = legacySubjects
  }
  return out
}

export function semesterRecord(state, n) {
  const key = String(n || 1)
  const rec = state && state.curriculum ? state.curriculum[key] : null
  return rec || { subjects: [], sgpa: null }
}

export function subjectsOf(state) {
  return semesterRecord(state, state && state.profile ? state.profile.semester : 1).subjects || []
}

export function creditsOf(subjects) {
  return (subjects || []).reduce((a, s) => a + (Number(s.credits) || 0), 0)
}

export function semesterLabel(profile) {
  const p = profile || defaultProfile()
  if (p.level === 'school') return `Class ${p.schoolClass} · ${p.board}`
  return `${p.degree} · Semester ${p.semester}`
}

/* ---------------- the maths ---------------- */

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d

// College: credit-weighted average of the SGPAs entered so far.
export function historyAverage(results, fallbackCredits = 24) {
  const rows = (results && results.semesters) || []
  if (!rows.length) return null
  const credits = fallbackCredits > 0 ? fallbackCredits : 24
  const total = rows.reduce((a, r) => a + r.sgpa * credits, 0)
  return { average: round(total / (rows.length * credits)), count: rows.length, creditsEach: credits }
}

// School: average percentage across the subjects entered.
export function marksAverage(results) {
  const rows = ((results && results.subjects) || []).filter((r) => Number.isFinite(r.marks))
  if (!rows.length) return null
  const pct = rows.map((r) => (r.marks / (r.outOf || 100)) * 100)
  return { average: round(pct.reduce((a, b) => a + b, 0) / pct.length), count: rows.length, rows: rows.map((r, i) => ({ ...r, pct: round(pct[i]) })) }
}

// The question he actually asks: what do I need in this exam to finish at target.
// CGPA: target = (past SGPA x past credits + needed x this credits) / total credits.
// Percentage: target = (sum of past percentages + needed) / (count + 1).
export function requiredNext({ profile, results, thisCredits, pastSgpa }) {
  const p = normalizeProfile(profile)
  const target = Number(p.targetValue) || 0
  if (p.targetKind === 'percentage') {
    const avg = marksAverage(results)
    if (!avg) return null
    const sum = avg.average * avg.count
    const needed = target * (avg.count + 1) - sum
    return {
      kind: 'percentage',
      target,
      have: avg.average,
      needed: round(Math.max(0, Math.min(100, needed)), 1),
      reachable: needed <= 100,
      raw: round(needed, 1),
      count: avg.count
    }
  }
  const rows = pastSgpa && pastSgpa.length ? pastSgpa : (results && results.semesters) || []
  // Nothing on file yet: there is no "what do I need" to work out, and a
  // number here would be invented. The Study view asks for past SGPAs instead.
  if (!rows.length) return null
  const credits = thisCredits > 0 ? thisCredits : 24
  const past = rows.map((r) => ({ sgpa: Number(r.sgpa) || 0, credits }))
  const pastCredits = past.reduce((a, r) => a + r.credits, 0)
  const earned = past.reduce((a, r) => a + r.sgpa * r.credits, 0)
  const have = pastCredits ? earned / pastCredits : null
  if (have === null) return null
  const neededRaw = (target * (pastCredits + credits) - earned) / credits
  return {
    kind: 'cgpa',
    target,
    have: have === null ? null : round(have),
    needed: round(Math.max(0, Math.min(10, neededRaw))),
    reachable: neededRaw <= 10,
    raw: round(neededRaw),
    count: past.length,
    thisCredits: credits
  }
}

// Which subject is dragging, and how much extra time it earns.
// Returns a multiplier per subject name: 1 is neutral, above 1 means more time.
export function weaknessFactors(subjects, results) {
  const out = {}
  const avg = marksAverage(results)
  if (!avg) return out
  const byName = {}
  for (const row of avg.rows) byName[row.name.toLowerCase()] = row.pct
  for (const s of subjects || []) {
    const pct = byName[String(s.name || '').toLowerCase()]
    if (!Number.isFinite(pct) || !avg.average) continue
    const gap = (avg.average - pct) / avg.average
    out[s.name] = round(1 + Math.max(-0.4, Math.min(0.8, gap * 1.6)), 2)
  }
  return out
}

// One paragraph the Study view can print, and the numbers behind it.
export function planInsight(state) {
  const profile = normalizeProfile(state && state.profile)
  const results = normalizeResults(state && state.results)
  const subjects = subjectsOf(state)
  const credits = creditsOf(subjects)
  const req = requiredNext({ profile, results, thisCredits: credits })
  const weakest = (() => {
    const avg = marksAverage(results)
    if (!avg || !avg.rows.length) return null
    return [...avg.rows].sort((a, b) => a.pct - b.pct)[0]
  })()
  const missing = subjects.filter((s) => !s.exam).length
  return { profile, results, subjects, credits, required: req, weakest, missingExams: missing }
}
