import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { focusTotals, sortTasks } from '../lib/model.mjs'
import { streakDays, subjectColor } from '../lib/subjects.mjs'
import { addDays, dayLabel, diffDays, fmtTime, fromKey, todayKey, weekDays, weekdayShort } from '../lib/dates.mjs'

// A tint of a colour, so a block can carry its category without shouting.
function tint(hex, alpha) {
  const h = String(hex || '').replace('#', '')
  if (h.length !== 6) return `rgba(128, 128, 128, ${alpha})`
  const n = parseInt(h, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

const hhmm = (mins) => {
  const m = Math.max(0, Math.round(mins))
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

// The Overview. One screen, no page scroll: a hero timer, today's tasks, today's
// schedule, a right rail of activity / focus split / reminders, and the week
// underneath. Every number is read from the data file.
export default function Dashboard({
  state,
  subjects,
  tasks,
  now,
  onSetSemester,
  onAddSubject,
  onEditSubject,
  onDeleteSubject,
  onOpen,
  onFocus,
  onRunSetup,
  onView
}) {
  const today = todayKey(now)
  const clock = state.settings.clock
  const isSchool = state.profile.level === 'school'

  const totals = useMemo(() => focusTotals(state.sessions, today), [state.sessions, today])
  const streak = streakDays(tasks, state.sessions, today)

  const block = Math.max(5, Number(state.settings.focusMinutes) || 25)
  const limit = block * 4
  const focusPct = limit ? Math.min(100, Math.round((totals.today / limit) * 100)) : 0

  const dayTasks = useMemo(() => sortTasks(tasks.filter((t) => t.date === today)), [tasks, today])
  const openToday = dayTasks.filter((t) => !t.done)
  const doneToday = dayTasks.length - openToday.length
  const timed = dayTasks.filter((t) => t.time)

  /* the last subject he put time into, for the hero subtitle */
  const lastSession = useMemo(
    () => (state.sessions || []).slice().sort((a, b) => String(b.endedAt || '').localeCompare(String(a.endedAt || '')))[0] || null,
    [state.sessions]
  )

  /* this week, Monday first, for the activity bars */
  const week = useMemo(() => weekDays(today, state.settings.weekStart), [today, state.settings.weekStart])
  const monday = useMemo(() => {
    const dow = fromKey(today).getDay()
    return addDays(today, dow === 0 ? -6 : 1 - dow)
  }, [today])
  const monToFri = useMemo(() => Array.from({ length: 5 }, (_, i) => addDays(monday, i)), [monday])

  const activity = useMemo(() => {
    const minutesOn = (d) =>
      (state.sessions || []).filter((s) => String(s.endedAt || '').slice(0, 10) === d).reduce((a, s) => a + (Number(s.minutes) || 0), 0)
    const days = monToFri.map((d) => ({ day: d, minutes: minutesOn(d) }))
    const week = days.reduce((a, d) => a + d.minutes, 0)
    const lastWeek = monToFri.reduce((a, d) => a + minutesOn(addDays(d, -7)), 0)
    return { days, week, lastWeek, max: Math.max(60, ...days.map((d) => d.minutes)) }
  }, [state.sessions, monToFri])

  /* the split of focus minutes by subject, last seven days */
  const split = useMemo(() => {
    const since = addDays(today, -6)
    const map = new Map()
    for (const s of state.sessions || []) {
      const day = String(s.endedAt || '').slice(0, 10)
      if (day < since) continue
      const key = s.subject || s.project || 'Unassigned'
      map.set(key, (map.get(key) || 0) + (Number(s.minutes) || 0))
    }
    const list = [...map.entries()].sort((a, b) => b[1] - a[1])
    const total = list.reduce((a, [, m]) => a + m, 0)
    const colorOf = (name) => {
      const sub = subjects.find((s) => s.name === name)
      return sub ? subjectColor(sub) : 'var(--line-3)'
    }
    return {
      total,
      slices: list.slice(0, 4).map(([name, minutes]) => ({ name, minutes, color: colorOf(name) })),
      rest: list.slice(4).reduce((a, [, m]) => a + m, 0)
    }
  }, [state.sessions, subjects, today])

  /* the donut: one arc per subject, built from the real minutes */
  const donutBg = useMemo(() => {
    if (!split.total) return 'var(--panel-3)'
    let at = 0
    const parts = split.slices.map((s) => {
      const from = at
      at += (s.minutes / split.total) * 100
      return `${s.color} ${from.toFixed(1)}% ${at.toFixed(1)}%`
    })
    if (split.rest) parts.push(`var(--panel-3) ${at.toFixed(1)}% 100%`)
    return `conic-gradient(${parts.join(', ')})`
  }, [split])

  /* reminders: exams with a date, then open tasks, soonest first */
  const reminders = useMemo(() => {
    const exams = subjects
      .filter((s) => s.exam && s.exam >= today)
      .map((s) => ({ kind: 'exam', at: s.exam, time: s.examTime, title: s.name, sub: 'Exam', color: subjectColor(s), id: 'x-' + s.id, subject: s }))
    const due = sortTasks(tasks.filter((t) => !t.done && t.date >= today))
      .slice(0, 6)
      .map((t) => ({ kind: 'task', at: t.date, time: t.time, title: t.title, sub: t.subject || t.category || 'Task', color: 'var(--line-3)', id: t.id, task: t, priority: t.priority }))
    return [...exams, ...due]
      .sort((a, b) => (a.at === b.at ? (a.time || '99:99').localeCompare(b.time || '99:99') : a.at < b.at ? -1 : 1))
      .slice(0, 3)
  }, [subjects, tasks, today])

  /* the week strip at the bottom: five day columns, or coarser spans */
  const [span, setSpan] = useState('Week')
  const [filter, setFilter] = useState('All')
  const filterNames = useMemo(() => {
    const names = [...new Set(tasks.filter((t) => week.includes(t.date)).map((t) => t.subject || t.category).filter(Boolean))]
    return ['All', ...names.slice(0, 6)]
  }, [tasks, week])
  const filterOn = filterNames.includes(filter) ? filter : 'All'

  const groups = useMemo(() => {
    const monthOf = (d) => String(d).slice(0, 7)
    if (span === 'Day') return [{ key: today, label: 'Today', sub: dayLabel(today, today), days: [today] }]
    if (span === 'Week') return monToFri.map((d) => ({ key: d, label: weekdayShort(d), sub: String(fromKey(d).getDate()), days: [d], today: d === today }))
    if (span === 'Month') {
      const first = `${monthOf(today)}-01`
      const out = []
      let start = first
      while (monthOf(start) === monthOf(today)) {
        const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => monthOf(d) === monthOf(today))
        out.push({ key: start, label: `Week ${out.length + 1}`, sub: `${fromKey(start).getDate()}–${fromKey(days[days.length - 1]).getDate()}`, days })
        start = addDays(start, 7)
      }
      return out.slice(0, 5)
    }
    return ['Q1', 'Q2', 'Q3', 'Q4'].map((q, i) => ({
      key: q,
      label: q,
      sub: ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][i],
      days: null,
      quarter: i
    }))
  }, [span, today, week, monToFri])

  const cardsFor = (g) => {
    if (g.quarter === undefined) {
      return sortTasks(tasks.filter((t) => g.days.includes(t.date))).filter((t) => filterOn === 'All' || (t.subject || t.category) === filterOn)
    }
    return sortTasks(
      tasks.filter((t) => {
        const m = Number(String(t.date).slice(5, 7)) - 1
        return String(t.date).slice(0, 4) === String(today).slice(0, 4) && Math.floor(m / 3) === g.quarter
      })
    ).filter((t) => filterOn === 'All' || (t.subject || t.category) === filterOn)
  }

  const lastWeekPct = activity.lastWeek ? Math.round(((activity.week - activity.lastWeek) / activity.lastWeek) * 100) : null
  const weekGoal = limit * 5
  const weekPct = weekGoal ? Math.min(100, Math.round((activity.week / weekGoal) * 100)) : 0

  return (
    <div className="view ov">
      <div className="ov-board">
        <section className="card ov-hero">
          <div className="ov-hero-head">
            <span className="ov-k">Focus timer</span>
            <span className="ov-note">{lastSession ? lastSession.subject || lastSession.project || 'Focus' : 'No session yet'}</span>
          </div>
          <div className="ov-ring-wrap">
            <div className="ov-ring" style={{ background: `conic-gradient(var(--accent) 0% ${focusPct}%, var(--panel-3) ${focusPct}% 100%)` }}>
              <button className="ov-play" onClick={() => onFocus({ preset: null })} aria-label="Start a focus session" title="Start a focus session (F)">
                <Icon name="clock" size={20} />
              </button>
            </div>
          </div>
          <div className="ov-hero-foot">
            <div className="ov-stat">
              <span className="ov-k">Today</span>
              <b className="mono">{hhmm(totals.today)}</b>
            </div>
            <div className="ov-stat">
              <span className="ov-k">Limits</span>
              <b className="mono">{hhmm(limit)}</b>
            </div>
          </div>
        </section>

        <section className="card ov-tasks">
          <div className="ov-head">
            <span className="ov-title">Today&apos;s tasks</span>
            <span className="ov-count">{openToday.length}</span>
            <button className="link-btn" onClick={() => onView('day')}>
              Manage <Icon name="right" size={9} />
            </button>
          </div>
          <div className="ov-list">
            {dayTasks.length === 0 ? <p className="empty-line">Nothing on today. Press N to add one.</p> : null}
            {dayTasks.slice(0, 6).map((t) => (
              <div className={'ov-task' + (t.done ? ' is-done' : '')} key={t.id}>
                <button className="ov-play-sm" onClick={() => onFocus({ preset: null })} aria-label={`Start a focus session on ${t.title}`}>
                  <Icon name="right" size={9} />
                </button>
                <button className="ov-task-body" onClick={() => onOpen(t)}>
                  <span className="ov-task-t">{t.title}</span>
                  <span className="ov-task-s">
                    {t.subject || t.category || 'Task'}
                    {t.duration ? ` · ${t.duration}m` : ''}
                  </span>
                </button>
                <span className={'ov-star' + (t.priority === 'high' ? ' is-on' : '')} title={t.priority === 'high' ? 'High priority' : 'Normal'}>
                  {t.priority === 'high' ? '★' : '☆'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card ov-classes">
          <div className="ov-head">
            <span className="ov-title">Today&apos;s schedule</span>
            <span className="ov-count">{timed.length}</span>
            <button className="link-btn" onClick={() => onView('week')}>
              View all <Icon name="right" size={9} />
            </button>
          </div>
          <div className="ov-list">
            {timed.length === 0 ? <p className="empty-line">Nothing timed today.</p> : null}
            {timed.slice(0, 5).map((t) => {
              const c = subjectColor(t.subject || t.category)
              return (
                <div className="ov-class" key={t.id}>
                  <span className="ov-chip mono">{fmtTime(t.time, clock)}</span>
                  <button
                    className={'ov-block' + (t.done ? ' is-done' : '')}
                    onClick={() => onOpen(t)}
                    style={{ background: tint(c, 0.15), borderLeftColor: c }}
                  >
                    <b>{t.title}</b>
                    <span>{t.subject || t.category || 'Task'}</span>
                  </button>
                </div>
              )
            })}
          </div>
        </section>

        <aside className="ov-rail">
          <section className="card ov-activity">
            <div className="ov-head">
              <span className="ov-title">Activity</span>
              {lastWeekPct !== null ? (
                <span className={'ov-delta' + (lastWeekPct >= 0 ? ' is-up' : ' is-down')}>
                  {lastWeekPct >= 0 ? '+' : ''}
                  {lastWeekPct}%
                </span>
              ) : null}
            </div>
            <div className="ov-activity-num">
              <b className="mono">{weekPct}%</b>
              <span>{hhmm(activity.week)} of {hhmm(weekGoal)}</span>
            </div>
            <div className="ov-bars">
              {activity.days.map((d) => {
                const pct = Math.round((d.minutes / limit) * 100)
                return (
                  <div className="ov-barcol" key={d.day} title={`${dayLabel(d.day, today)}: ${d.minutes}m`}>
                    <span className={'ov-bar' + (d.day === today ? ' is-today' : '')} style={{ height: `${Math.max(4, (d.minutes / activity.max) * 100)}%` }} />
                    <span className="ov-barlab">{weekdayShort(d.day)}</span>
                    <span className="ov-barpct">{Math.min(100, pct)}%</span>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="card ov-split">
            <div className="ov-head">
              <span className="ov-title">Focus split</span>
              <span className="ov-note">7 days</span>
            </div>
            <div className="ov-split-row">
              <div className="ov-donut" style={{ background: donutBg }}>
                <div className="ov-donut-mid">
                  <b className="mono">{split.slices.length}</b>
                </div>
              </div>
              <ul className="ov-legend">
                {split.slices.length === 0 ? <li className="dim">No sessions yet</li> : null}
                {split.slices.map((s) => (
                  <li key={s.name}>
                    <i style={{ background: s.color }} />
                    <span>{s.name}</span>
                    <b>{Math.round((s.minutes / split.total) * 100)}%</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="card ov-reminders">
            <div className="ov-head">
              <span className="ov-title">Reminders</span>
              <button className="link-btn" onClick={() => onView('day')}>
                Manage <Icon name="right" size={9} />
              </button>
            </div>
            <div className="ov-list">
              {reminders.length === 0 ? <p className="empty-line">Nothing ahead.</p> : null}
              {reminders.map((u) => {
                const d = diffDays(u.at, today)
                return (
                  <button className="ov-rem" key={u.id} onClick={() => (u.kind === 'task' ? onOpen(u.task) : onEditSubject(u.subject))}>
                    <span className="ov-rem-time mono">{u.time ? fmtTime(u.time, clock) : d === 0 ? 'today' : d === 1 ? 'tmrw' : dayLabel(u.at, today)}</span>
                    <span className="ov-rem-body">
                      <b>{u.title}</b>
                      <em>{u.kind === 'exam' ? 'Exam' : u.sub}</em>
                    </span>
                    <span className={'ov-pill' + (u.kind === 'exam' || u.priority === 'high' ? ' is-high' : u.priority === 'low' ? ' is-low' : '')}>
                      {u.kind === 'exam' ? 'exam' : u.priority === 'high' ? 'high' : u.priority === 'low' ? 'low' : 'med'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        </aside>

        <section className="card ov-projects">
          <div className="ov-proj-head">
            <span className="ov-title">This week</span>
            <button className="ov-filter" onClick={() => setFilter(filterNames[(filterNames.indexOf(filterOn) + 1) % filterNames.length])} title="Cycle the subject filter">
              <Icon name="filter" size={10} /> {filterOn === 'All' ? 'All subjects' : filterOn}
            </button>
            <div className="ov-tabs">
              {['Day', 'Week', 'Month', 'Year'].map((t) => (
                <button key={t} className={'ov-tab' + (span === t ? ' is-on' : '')} onClick={() => setSpan(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="ov-cols" style={{ '--cols': groups.length }}>
            {groups.map((g) => {
              const items = cardsFor(g)
              return (
                <div className={'ov-col' + (g.today ? ' is-today' : '')} key={g.key}>
                  <div className="ov-col-head">
                    <span className="ov-col-lab">{g.label}</span>
                    <span className="ov-col-sub mono">{g.sub}</span>
                  </div>
                  <div className="ov-col-list">
                    {items.length === 0 ? <span className="ov-col-empty">—</span> : null}
                    {items.slice(0, 3).map((t) => {
                      const tone = t.priority === 'high' ? 'high' : t.priority === 'low' ? 'low' : 'med'
                      const pri = t.priority === 'high' ? 'High' : t.priority === 'low' ? 'Low' : 'Med'
                      return (
                        <button
                          className={'ov-card2' + (t.done ? ' is-done' : '')}
                          key={t.id}
                          onClick={() => onOpen(t)}
                          style={{ background: `var(--tint-${tone})`, borderLeftColor: `var(--pill-${tone}-ink)` }}
                        >
                          <span className={'ov-pri' + (t.priority === 'high' ? ' is-high' : t.priority === 'low' ? ' is-low' : '')}>{pri}</span>
                          <b>{t.title}</b>
                          {t.notes ? <em>{t.notes}</em> : t.subject || t.category ? <em>{t.subject || t.category}</em> : null}
                          <span className="ov-meta">
                            {t.time ? (
                              <span>
                                <Icon name="clock" size={9} /> {fmtTime(t.time, clock)}
                              </span>
                            ) : null}
                            {t.duration ? (
                              <span>
                                <Icon name="flag" size={9} /> {t.duration}m
                              </span>
                            ) : null}
                          </span>
                        </button>
                      )
                    })}
                    {items.length > 3 ? <span className="ov-more">+{items.length - 3} more</span> : null}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
