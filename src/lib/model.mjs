import { addDays, addMonths, fromKey, sessionDay, toKey, weekdayIndex } from './dates.mjs'
import { normalizeSubjects } from './subjects.mjs'
import { defaultProfile, normalizeCurriculum, normalizeProfile, normalizeResults, normalizeTargetExam } from './academics.mjs'

export const CATEGORIES = [
  { name: 'Study', color: '#4F8DF7' },
  { name: 'Code', color: '#A57BF5' },
  { name: 'College', color: '#37D399' },
  { name: 'Health', color: '#FF6FA5' },
  { name: 'Personal', color: '#e8b45c' }
]

export const PRIORITIES = [
  { id: 'high', label: 'High', color: '#f2545b' },
  { id: 'medium', label: 'Medium', color: '#e8b45c' },
  { id: 'low', label: 'Low', color: '#6e7783' }
]

const EXTRA_COLORS = ['#7fd6ce', '#f0a6ca', '#c3d96b', '#8fa4f3', '#e0a06a', '#a8d5a2']

export function uid() {
  try {
    return crypto.randomUUID()
  } catch (_) {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
  }
}

export function nowIso() {
  return new Date().toISOString()
}

export function categoryColor(name) {
  const found = CATEGORIES.find((c) => c.name.toLowerCase() === String(name || '').toLowerCase())
  if (found) return found.color
  const key = String(name || 'x')
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 9973
  return EXTRA_COLORS[hash % EXTRA_COLORS.length]
}

export function priorityMeta(id) {
  return PRIORITIES.find((p) => p.id === id) || PRIORITIES[1]
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

export function makeTask(partial = {}) {
  const t = {
    id: uid(),
    title: 'Untitled',
    notes: '',
    date: toKey(new Date()),
    time: null,
    duration: null,
    priority: 'medium',
    category: 'Personal',
    done: false,
    doneAt: null,
    recurrence: null,
    kind: 'task',
    remind: null,
    seriesId: null,
    sample: false,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
  const merged = { ...t, ...partial }
  if (!DATE_RE.test(String(merged.date))) merged.date = t.date
  if (merged.time && !TIME_RE.test(String(merged.time))) merged.time = null
  if (!['high', 'medium', 'low'].includes(merged.priority)) merged.priority = 'medium'
  if (!['task', 'study', 'assignment', 'class', 'exam'].includes(String(merged.kind))) merged.kind = 'task'
  merged.title = String(merged.title || 'Untitled').slice(0, 240)
  merged.notes = String(merged.notes || '')
  merged.category = String(merged.category || 'Personal').slice(0, 40)
  merged.done = Boolean(merged.done)
  merged.seriesId = merged.seriesId || null
  return merged
}

export function normalizeTask(raw) {
  if (!raw || typeof raw !== 'object') return null
  return makeTask({
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    title: raw.title,
    notes: raw.notes,
    date: raw.date,
    time: raw.time || null,
    duration: Number.isFinite(Number(raw.duration)) && Number(raw.duration) > 0 ? Number(raw.duration) : null,
    priority: raw.priority,
    category: raw.category,
    kind: raw.kind,
    done: raw.done,
    doneAt: raw.doneAt || null,
    recurrence:
      raw.recurrence && typeof raw.recurrence === 'object' && ['daily', 'weekly', 'monthly'].includes(raw.recurrence.freq)
        ? {
            freq: raw.recurrence.freq,
            interval: Math.max(1, Number(raw.recurrence.interval) || 1),
            weekday:
              raw.recurrence.weekday === 0 || raw.recurrence.weekday
                ? Math.min(6, Math.max(0, Number(raw.recurrence.weekday)))
                : null
          }
        : null,
    remind: raw.remind === 0 ? 0 : raw.remind !== null && Number.isFinite(Number(raw.remind)) ? Number(raw.remind) : null,
    seriesId: raw.seriesId || null,
    sample: Boolean(raw.sample),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso()
  })
}

export function defaultState() {
  return {
    version: 3,
    tasks: [],
    profile: defaultProfile(),
    curriculum: normalizeCurriculum(null),
    targetExam: normalizeTargetExam(null),
    results: { semesters: [], subjects: [] },
    projects: [],
    sessions: [],
    routine: [],
    settings: {
      defaultRemind: 10,
      clock: '12',
      weekStart: 1,
      focusMinutes: 25,
      seenKeys: false,
      // Where the floating focus widget was last dragged. Null means top right.
      widgetPos: null
    },
    fired: [],
    createdAt: nowIso()
  }
}

function normalizeSession(raw) {
  if (!raw || typeof raw !== 'object') return null
  const minutes = Math.round(Number(raw.minutes))
  if (!Number.isFinite(minutes) || minutes <= 0) return null
  // Older files kept no real start time: it was stamped equal to the end. Fall
  // back to the session's own end, never to now, so opening a file cannot move
  // a session into today and rewrite the totals.
  const endedAt = raw.endedAt || raw.startedAt || nowIso()
  const startedAt = raw.startedAt || endedAt
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    subject: raw.subject ? String(raw.subject).slice(0, 40) : null,
    project: raw.project ? String(raw.project).slice(0, 40) : null,
    taskId: raw.taskId || null,
    minutes: Math.min(600, minutes),
    startedAt,
    endedAt
  }
}

export function normalizeState(raw) {
  const base = defaultState()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const tasks = Array.isArray(raw.tasks) ? raw.tasks.map(normalizeTask).filter(Boolean) : []
  const settings = { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) }
  if (!Number.isFinite(Number(settings.defaultRemind))) settings.defaultRemind = 10
  if (!['12', '24'].includes(String(settings.clock))) settings.clock = '12'
  if (![0, 1].includes(Number(settings.weekStart))) settings.weekStart = 1
  if (!Number.isFinite(Number(settings.focusMinutes)) || Number(settings.focusMinutes) < 5) settings.focusMinutes = 25
  // A dragged widget position is kept as it was given, or dropped to null so
  // the widget falls back to its top-right spot.
  const wp = settings.widgetPos
  settings.widgetPos =
    wp && typeof wp === 'object' && Number.isFinite(Number(wp.x)) && Number.isFinite(Number(wp.y))
      ? { x: Math.round(Number(wp.x)), y: Math.round(Number(wp.y)) }
      : null
  const fired = Array.isArray(raw.fired) ? raw.fired.filter((k) => typeof k === 'string').slice(-500) : []
  // v2 kept one flat subject list; it becomes the list for the semester it was written for.
  const legacy = Array.isArray(raw.subjects) ? normalizeSubjects(raw.subjects, []) : null
  // A store written before setup existed carries its answers in settings only.
  const legacyTarget = Number(settings.cgpaTarget)
  const profile = normalizeProfile(
    raw.profile || (Number.isFinite(legacyTarget) && legacyTarget > 0 ? { setupDone: true, targetValue: legacyTarget } : {})
  )
  // No curriculum and no v2 list: the app is simply empty. Nothing is filled in
  // on the person's behalf, so a fresh install and an emptied one look the same.
  const curriculum = normalizeCurriculum(raw.curriculum || null, legacy, profile.semester)
  for (const n of Object.keys(curriculum)) {
    curriculum[n].subjects = normalizeSubjects(curriculum[n].subjects, [])
  }
  const results = normalizeResults(raw.results)
  const targetExam = normalizeTargetExam(raw.targetExam)
  const projects = Array.isArray(raw.projects)
    ? raw.projects.filter((p) => typeof p === 'string' && p.trim()).map((p) => p.slice(0, 40)).slice(0, 20)
    : []
  const sessions = Array.isArray(raw.sessions) ? raw.sessions.map(normalizeSession).filter(Boolean).slice(-2000) : []
  const routine = Array.isArray(raw.routine)
    ? raw.routine
        .filter((r) => r && typeof r === 'object' && r.label)
        .map((r) => ({
          id: typeof r.id === 'string' && r.id ? r.id : uid(),
          label: String(r.label).slice(0, 120),
          doneDate: /^\d{4}-\d{2}-\d{2}$/.test(String(r.doneDate)) ? r.doneDate : null
        }))
    : []
  return {
    version: 3,
    tasks,
    profile,
    curriculum,
    targetExam,
    results,
    projects,
    sessions,
    routine,
    settings,
    fired,
    createdAt: raw.createdAt || base.createdAt
  }
}

export function focusTotals(sessions, todayK) {
  const weekStart = addDays(todayK, -6)
  let today = 0
  let week = 0
  const bySubject = {}
  const byProject = {}
  for (const s of sessions) {
    const day = sessionDay(s)
    if (day === todayK) today += s.minutes
    if (day >= weekStart && day <= todayK) {
      week += s.minutes
      if (s.subject) bySubject[s.subject] = (bySubject[s.subject] || 0) + s.minutes
      if (s.project) byProject[s.project] = (byProject[s.project] || 0) + s.minutes
    }
  }
  return { today, week, bySubject, byProject }
}

export function nextOccurrence(task, todayK) {
  const rec = task.recurrence
  if (!rec) return null
  let date = task.date
  const step = () => {
    if (rec.freq === 'daily') {
      date = addDays(date, Math.max(1, rec.interval || 1))
    } else if (rec.freq === 'weekly') {
      if (rec.weekday !== null && rec.weekday !== undefined) {
        date = addDays(date, 1)
        let guard = 0
        while (weekdayIndex(date) !== Number(rec.weekday) && guard++ < 14) date = addDays(date, 1)
      } else {
        date = addDays(date, 7 * Math.max(1, rec.interval || 1))
      }
    } else {
      date = addMonths(date, Math.max(1, rec.interval || 1))
    }
  }
  step()
  let guard = 0
  while (date < todayK && guard++ < 500) step()
  return {
    ...task,
    id: uid(),
    date,
    done: false,
    doneAt: null,
    seriesId: task.seriesId || task.id,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
}

export function timeKey(t) {
  return `${t.date}T${t.time || '99:99'}`
}

export function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const ka = timeKey(a)
    const kb = timeKey(b)
    return ka < kb ? -1 : ka > kb ? 1 : 0
  })
}

export function dayStats(tasks, dateKey) {
  const day = tasks.filter((t) => t.date === dateKey)
  const done = day.filter((t) => t.done).length
  const total = day.length
  const highLeft = day.filter((t) => !t.done && t.priority === 'high').length
  return { total, done, open: total - done, pct: total ? Math.round((done / total) * 100) : 0, highLeft }
}

export function rangeStats(tasks, fromKey, toKeyStr) {
  const inRange = tasks.filter((t) => t.date >= fromKey && t.date <= toKeyStr)
  const done = inRange.filter((t) => t.done).length
  return { total: inRange.length, done, pct: inRange.length ? Math.round((done / inRange.length) * 100) : 0 }
}

export function upcoming(tasks, now = new Date()) {
  const nowKey = toKey(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  return (
    tasks
      .filter((t) => !t.done)
      .filter((t) => {
        if (t.date > nowKey) return true
        if (t.date < nowKey) return false
        if (!t.time) return false
        const [h, m] = t.time.split(':').map(Number)
        return h * 60 + m >= nowMin
      })
      .sort((a, b) => (timeKey(a) < timeKey(b) ? -1 : 1))[0] || null
  )
}

export function isOverdue(t, now = new Date()) {
  if (t.done) return false
  const nowKey = toKey(now)
  if (t.date < nowKey) return true
  if (t.date > nowKey) return false
  if (!t.time) return false
  const [h, m] = t.time.split(':').map(Number)
  return h * 60 + m < now.getHours() * 60 + now.getMinutes()
}
