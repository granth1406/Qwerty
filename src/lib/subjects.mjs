// Subjects, study blocks and streaks.
//
// The app ships with no subjects, no credits, no exam dates and no results.
// Everything here is a helper for data the person entered themselves. The one
// constant is the grade scale, which is a neutral default they can live with.

import { sessionDay } from './dates.mjs'

export const GRADE_SCALE = 'O=10 · A+=9 · A=8 · B+=7 · B=6'

// Subject colours are identity, not decoration: a fixed palette, chosen by a
// stable hash so a subject keeps its colour when it is renamed or reordered.
export const SUBJECT_PALETTE = [
  '#F4512C', '#4F8DF7', '#37D399', '#A57BF5',
  '#F5B22B', '#2FC7C0', '#FF6FA5', '#7C8CF8',
  '#63C46B', '#F08A3C'
]

export function colorFor(key) {
  const k = String(key || '')
  let hash = 0
  for (let i = 0; i < k.length; i++) hash = (hash * 31 + k.charCodeAt(i)) % 9973
  return SUBJECT_PALETTE[hash % SUBJECT_PALETTE.length]
}

export function subjectColor(subject) {
  if (subject && typeof subject === 'object') return subject.color || colorFor(subject.id || subject.name)
  return colorFor(subject)
}

export function makeSubject(partial = {}) {
  const name = String(partial.name || 'Subject').slice(0, 40)
  const id = String(partial.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'subject').slice(0, 40)
  return {
    id,
    name,
    full: String(partial.full || name).slice(0, 80),
    code: partial.code ? String(partial.code).slice(0, 20) : null,
    credits: Math.max(0, Math.min(12, Number(partial.credits) || 0)),
    exam: /^\d{4}-\d{2}-\d{2}$/.test(String(partial.exam)) ? partial.exam : null,
    examTime: /^\d{2}:\d{2}$/.test(String(partial.examTime)) ? partial.examTime : null,
    status: ['scheduled', 'done', 'graded', 'optional', 'unknown'].includes(partial.status) ? partial.status : 'scheduled',
    grade: partial.grade ? String(partial.grade).slice(0, 3) : null,
    color: partial.color || colorFor(id)
  }
}

export function normalizeSubject(raw) {
  if (!raw || typeof raw !== 'object' || !raw.name) return null
  return makeSubject(raw)
}

// `fallback` is only used when the caller has no list at all. An empty array
// stays empty: deleting every subject must stick.
export function normalizeSubjects(raw, fallback) {
  if (!Array.isArray(raw)) return (fallback || []).map((s) => makeSubject(s))
  return raw.map(normalizeSubject).filter(Boolean)
}

// Study blocks: weight each exam by credits, how soon it is, and how weak the
// subject is compared with the person's own average. Weakest gets the most time.
export function suggestBlocks(subjects, tasks, todayKey, count = 4, factors = {}) {
  const now = new Date()
  const upcoming = subjects
    .filter((s) => s.exam && s.exam >= todayKey)
    .map((s) => {
      const days = Math.max(1, Math.round((new Date(s.exam + 'T00:00:00') - new Date(todayKey + 'T00:00:00')) / 86400000))
      const weak = Number(factors[s.name]) > 0 ? Number(factors[s.name]) : 1
      return { ...s, days, weight: ((s.credits || 3) / days) * weak }
    })
    .sort((a, b) => b.weight - a.weight)
  if (!upcoming.length) return []

  const out = []
  const used = new Set()
  const slots = ['09:00', '11:00', '15:00', '18:00', '20:00']
  let day = todayKey
  for (let guard = 0; out.length < count && guard < 20; guard++) {
    const free = upcoming.filter((s) => (s.exam || '') > day)
    const pick = free.length ? free[0] : upcoming[0]
    let placed = false
    for (const time of slots) {
      const key = `${day}T${time}`
      if (used.has(key)) continue
      const clash = tasks.some((t) => t.date === day && t.time === time && !t.done)
      const past = day === todayKey && time <= `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      if (clash || past) continue
      used.add(key)
      const weak = Number(factors[pick.name]) > 1
      out.push({
        subject: pick.name,
        subjectId: pick.id,
        date: day,
        time,
        minutes: weak ? 120 : 90,
        reason: `${pick.days} day${pick.days === 1 ? '' : 's'} to ${pick.name} · ${pick.credits} credits${weak ? ' · below your average' : ''}`
      })
      placed = true
      break
    }
    if (!placed) day = addOneDay(day)
    else if (out.length % 2 === 0) day = addOneDay(day)
    if (placed) upcoming.push(upcoming.shift())
  }
  return out
}

function addOneDay(key) {
  const d = new Date(key + 'T00:00:00')
  d.setDate(d.getDate() + 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function streakDays(tasks, sessions, todayKey) {
  const active = new Set()
  for (const t of tasks) {
    if (t.done && t.doneAt) active.add(String(t.doneAt).slice(0, 10))
    if (t.done) active.add(t.date)
  }
  for (const s of sessions) if (s && (s.startedAt || s.endedAt)) active.add(sessionDay(s))
  let streak = 0
  let cursor = todayKey
  if (!active.has(cursor)) {
    const d = new Date(cursor + 'T00:00:00')
    d.setDate(d.getDate() - 1)
    cursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  while (active.has(cursor) && streak < 400) {
    streak++
    const d = new Date(cursor + 'T00:00:00')
    d.setDate(d.getDate() - 1)
    cursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  return streak
}
