// Natural-language quick add: "maths revision tomorrow 6pm #study !high"
import { addDays, fromKey, pad, toKey } from './dates.mjs'

const WEEKDAYS = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6
}
const MONTHS = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3,
  may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7,
  september: 8, sep: 8, sept: 8, october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11
}

const WD_PATTERN = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat'
const MO_PATTERN = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec'

function nextWeekday(todayKey, targetDow) {
  const base = fromKey(todayKey)
  let delta = (targetDow - base.getDay() + 7) % 7
  if (delta === 0) delta = 7
  return addDays(todayKey, delta)
}

function cleanTitle(text) {
  let t = text.replace(/\s+/g, ' ').trim()
  t = t.replace(/^[,;:\-\u2013\s]+/, '').replace(/[,;:\-\u2013\s]+$/, '')
  t = t.replace(/^(?:at|on|for|by|from|in|the)\s+/i, '')
  t = t.replace(/\s+(?:at|on|for|by|from|in|the)$/i, '')
  t = t.replace(/\s+/g, ' ').trim()
  if (!t) return ''
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function parseQuickAdd(input, opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date()
  const today = opts.todayKey || toKey(now)
  const res = {
    title: '',
    date: today,
    dateExplicit: false,
    time: null,
    priority: 'medium',
    category: null,
    recurrence: null,
    duration: null,
    remind: null
  }
  let s = ' ' + String(input || '') + ' '
  const setDate = (key) => {
    res.date = key
    res.dateExplicit = true
  }

  // priority
  s = s.replace(/(^|\s)!(high|medium|med|low)\b/gi, (m, sp, word) => {
    const w = word.toLowerCase()
    res.priority = w.startsWith('h') ? 'high' : w.startsWith('l') ? 'low' : 'medium'
    return sp
  })
  s = s.replace(/(^|\s)(!{1,3})(?=\s|$)/g, (m, sp, bangs) => {
    res.priority = bangs.length >= 3 ? 'high' : bangs.length === 2 ? 'medium' : 'low'
    return sp
  })
  s = s.replace(/\b(urgent|asap)\b/gi, () => {
    res.priority = 'high'
    return ' '
  })

  // category
  s = s.replace(/(^|\s)#([\p{L}\d_-]+)/gu, (m, sp, tag) => {
    res.category = tag.replace(/[-_]+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase())
    return sp
  })

  // reminders (before durations, both use "10m")
  s = s.replace(/\bno\s+remind(?:er)?\b/gi, () => {
    res.remind = 0
    return ' '
  })
  s = s.replace(/\bremind(?:er)?\s+(?:me\s+)?(\d+)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours)\b/gi, (m, n, unit) => {
    const mult = /^h/i.test(unit) ? 60 : 1
    res.remind = Math.max(0, Number(n) * mult)
    return ' '
  })

  // duration
  s = s.replace(/\bfor\s+(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes)\b/gi, (m, n) => {
    res.duration = Math.round(Number(n))
    return ' '
  })
  s = s.replace(/\bfor\s+(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)\b/gi, (m, n) => {
    res.duration = Math.round(Number(n) * 60)
    return ' '
  })

  // recurrence
  s = s.replace(/\bevery\s+day\b|\bdaily\b/gi, () => {
    res.recurrence = { freq: 'daily', interval: 1 }
    return ' '
  })
  s = s.replace(/\bevery\s+(\d+)\s+days?\b/gi, (m, n) => {
    res.recurrence = { freq: 'daily', interval: Math.max(1, Number(n)) }
    return ' '
  })
  s = s.replace(/\bevery\s+week\b|\bweekly\b/gi, () => {
    res.recurrence = { freq: 'weekly', interval: 1 }
    return ' '
  })
  s = s.replace(/\bevery\s+month\b|\bmonthly\b/gi, () => {
    res.recurrence = { freq: 'monthly', interval: 1 }
    return ' '
  })
  s = s.replace(new RegExp(`\\bevery\\s+(${WD_PATTERN})\\b`, 'gi'), (m, wd) => {
    const dow = WEEKDAYS[wd.toLowerCase()]
    res.recurrence = { freq: 'weekly', interval: 1, weekday: dow }
    return ' '
  })

  // time
  s = s.replace(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/gi, (m, h, mm, ap) => {
    let H = Number(h) % 12
    if (/^p/i.test(ap)) H += 12
    res.time = `${pad(H)}:${pad(mm ? Number(mm) : 0)}`
    return ' '
  })
  s = s.replace(/\b(?:at\s+)?(\d{1,2}):(\d{2})\b/g, (m, h, mm) => {
    const H = Number(h)
    if (H > 23 || Number(mm) > 59) return m
    res.time = `${pad(H)}:${pad(mm)}`
    return ' '
  })
  s = s.replace(/\bat\s+(\d{1,2})\b/gi, (m, h) => {
    const H = Number(h)
    if (H > 23) return m
    res.time = `${pad(H)}:00`
    return ' '
  })

  // date
  s = s.replace(/\btoday\b/gi, () => {
    setDate(today)
    return ' '
  })
  s = s.replace(/\btonight\b/gi, () => {
    setDate(today)
    if (!res.time) res.time = '20:00'
    return ' '
  })
  s = s.replace(/\btomorrow\b|\btmrw\b|\btmr\b/gi, () => {
    setDate(addDays(today, 1))
    return ' '
  })
  s = s.replace(/\byesterday\b/gi, () => {
    setDate(addDays(today, -1))
    return ' '
  })
  s = s.replace(new RegExp(`\\bnext\\s+(${WD_PATTERN})\\b`, 'gi'), (m, wd) => {
    setDate(nextWeekday(today, WEEKDAYS[wd.toLowerCase()]))
    return ' '
  })
  s = s.replace(new RegExp(`\\b(${WD_PATTERN})\\b`, 'gi'), (m, wd) => {
    setDate(nextWeekday(today, WEEKDAYS[wd.toLowerCase()]))
    return ' '
  })
  s = s.replace(/\bin\s+(\d+)\s+days?\b/gi, (m, n) => {
    setDate(addDays(today, Number(n)))
    return ' '
  })
  s = s.replace(/\bin\s+(\d+)\s+weeks?\b/gi, (m, n) => {
    setDate(addDays(today, Number(n) * 7))
    return ' '
  })
  s = s.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => {
    setDate(m)
    return ' '
  })
  s = s.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MO_PATTERN})\\b`, 'gi'), (m, d, mo) => {
    const day = Number(d)
    const month = MONTHS[mo.toLowerCase()]
    const y = fromKey(today).getFullYear()
    let key = `${y}-${pad(month + 1)}-${pad(day)}`
    if (key < today) key = `${y + 1}-${pad(month + 1)}-${pad(day)}`
    setDate(key)
    return ' '
  })
  s = s.replace(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/g, (m, d, mo, y) => {
    const day = Number(d)
    const month = Number(mo)
    if (month < 1 || month > 12 || day < 1 || day > 31) return m
    const year = y ? (Number(y) < 100 ? 2000 + Number(y) : Number(y)) : fromKey(today).getFullYear()
    let key = `${year}-${pad(month)}-${pad(day)}`
    if (!y && key < today) key = `${year + 1}-${pad(month)}-${pad(day)}`
    setDate(key)
    return ' '
  })

  if (res.recurrence && res.recurrence.weekday != null && !res.dateExplicit) {
    setDate(nextWeekday(today, res.recurrence.weekday))
  }

  res.title = cleanTitle(s)
  return res
}
