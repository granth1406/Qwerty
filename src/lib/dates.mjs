// Small date helpers. Everything is local-time and keyed by 'YYYY-MM-DD'.
export const pad = (n) => String(n).padStart(2, '0')

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromKey(key) {
  const [y, m, d] = String(key).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/* The day a session counts for: the day it started, so a session that runs
   past midnight still lands on the day the work happened. */
export function sessionDay(session) {
  const iso = session && (session.startedAt || session.endedAt)
  return String(iso || '').slice(0, 10)
}

export function todayKey(now = new Date()) {
  return toKey(now)
}

export function addDays(key, n) {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

export function addMonths(key, n) {
  const d = fromKey(key)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toKey(d)
}

export function diffDays(a, b) {
  return Math.round((fromKey(a).getTime() - fromKey(b).getTime()) / 86400000)
}

export function weekdayIndex(key) {
  return fromKey(key).getDay()
}

export function startOfWeek(key, weekStart = 1) {
  const d = fromKey(key)
  const shift = (d.getDay() - weekStart + 7) % 7
  d.setDate(d.getDate() - shift)
  return toKey(d)
}

export function weekDays(key, weekStart = 1) {
  const start = startOfWeek(key, weekStart)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function monthMatrix(key, weekStart = 1) {
  const d = fromKey(key)
  const first = new Date(d.getFullYear(), d.getMonth(), 1)
  const offset = (first.getDay() - weekStart + 7) % 7
  const start = new Date(first)
  start.setDate(1 - offset)
  const cells = []
  for (let i = 0; i < 42; i++) {
    const c = new Date(start)
    c.setDate(start.getDate() + i)
    cells.push({ key: toKey(c), inMonth: c.getMonth() === d.getMonth(), day: c.getDate() })
  }
  return cells
}

export function isoWeek(key) {
  const d = fromKey(key)
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dayNr = (target.getDay() + 6) % 7
  target.setDate(target.getDate() - dayNr + 3)
  const firstThursday = new Date(target.getFullYear(), 0, 4)
  const fDayNr = (firstThursday.getDay() + 6) % 7
  firstThursday.setDate(firstThursday.getDate() - fDayNr + 3)
  return 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 86400000))
}

export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function weekdayLong(key) {
  return WEEKDAY_LONG[weekdayIndex(key)]
}

export function weekdayShort(key) {
  return WEEKDAY_SHORT[weekdayIndex(key)]
}

export function monthName(key) {
  return MONTH_LONG[fromKey(key).getMonth()]
}

export function minutesOf(hhmm) {
  if (!hhmm) return null
  const [h, m] = String(hhmm).split(':').map(Number)
  if (Number.isNaN(h)) return null
  return h * 60 + (Number.isNaN(m) ? 0 : m)
}

export function hhmmOf(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

export function fmtTime(hhmm, clock = '12') {
  if (!hhmm) return ''
  const [hRaw, mRaw] = String(hhmm).split(':')
  const h = Number(hRaw)
  const m = Number(mRaw || 0)
  if (Number.isNaN(h)) return ''
  if (clock === '24') return `${pad(h)}:${pad(m)}`
  const suffix = h < 12 ? 'am' : 'pm'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${pad(m)} ${suffix}`
}

export function fmtDuration(minutes) {
  const m = Number(minutes) || 0
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h}h ${rest}m` : `${h}h`
}

export function relUntil(targetMs, nowMs = Date.now()) {
  const diff = targetMs - nowMs
  const abs = Math.abs(diff)
  const mins = Math.round(abs / 60000)
  if (mins < 1) return diff >= 0 ? 'now' : 'just now'
  let text
  if (mins < 60) text = `${mins}m`
  else if (mins < 1440) {
    const h = Math.floor(mins / 60)
    const m = mins % 60
    text = m ? `${h}h ${m}m` : `${h}h`
  } else text = `${Math.round(mins / 1440)}d`
  return diff >= 0 ? `in ${text}` : `${text} ago`
}

export function dayLabel(key, today = todayKey()) {
  const d = diffDays(key, today)
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d > 1 && d < 7) return weekdayLong(key)
  return `${weekdayShort(key)} ${fromKey(key).getDate()} ${MONTH_SHORT[fromKey(key).getMonth()]}`
}

export function longDate(key) {
  const d = fromKey(key)
  return `${weekdayLong(key)}, ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`
}

export function greeting(now = new Date()) {
  const h = now.getHours()
  if (h < 5) return 'Still up'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  if (h < 22) return 'Good evening'
  return 'Late night'
}
