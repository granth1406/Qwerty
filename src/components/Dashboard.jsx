import React, { useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { EmptyState } from './TaskItem.jsx'
import { categoryColor, focusTotals, sortTasks } from '../lib/model.mjs'
import { SEMESTERS, historyAverage, marksAverage, planInsight } from '../lib/academics.mjs'
import { subjectColor } from '../lib/subjects.mjs'
import { addDays, dayLabel, diffDays, fmtDuration, fmtTime, fromKey, todayKey, weekDays, weekdayShort } from '../lib/dates.mjs'

const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Numbers that count up once when they land. Short, linear-ish, and skipped
// entirely when the system asks for less motion.
function useCountUp(value, ms = 620) {
  const [shown, setShown] = useState(reduced() ? value : 0)
  const from = useRef(0)
  useEffect(() => {
    if (typeof value !== 'number' || !isFinite(value)) return undefined
    if (reduced()) {
      setShown(value)
      from.current = value
      return undefined
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t) => {
      const p = Math.min(1, (t - start) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      setShown(a + (value - a) * e)
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return shown
}

// The hero dial: one arc, swept once on mount.
function Gauge({ pct, size = 146, stroke = 9, children }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const t = requestAnimationFrame(() => setOn(true))
    return () => cancelAnimationFrame(t)
  }, [])
  const p = Math.max(0, Math.min(100, Number(pct) || 0))
  const shown = on ? p : 0
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const cx = size / 2
  return (
    <div className="gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={cx} cy={cx} r={r} className="gauge-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          className="gauge-fill"
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c - (shown / 100) * c}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cx})`}
        />
      </svg>
      <div className="gauge-in">{children}</div>
    </div>
  )
}

// The dashboard. Every number on it is read from the data file: no tile is
// filled with a placeholder, and a tile with nothing behind it says so.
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

  const history = useMemo(() => historyAverage(state.results), [state.results])
  const marks = useMemo(() => marksAverage(state.results), [state.results])
  const insight = useMemo(() => planInsight(state), [state])
  const totals = useMemo(() => focusTotals(state.sessions, today), [state.sessions, today])

  const rows = useMemo(
    () => (state.results.semesters || []).slice().sort((a, b) => (Number(a.sem) || 0) - (Number(b.sem) || 0)),
    [state.results.semesters]
  )
  const latest = rows.length ? rows[rows.length - 1] : null
  const previous = rows.length > 1 ? rows[rows.length - 2] : null

  const credits = subjects.reduce((a, s) => a + (Number(s.credits) || 0), 0)
  const target = Number(state.profile.targetValue) || 0
  const cgpa = history ? history.average : null
  const gap = cgpa !== null && target > 0 ? cgpa - target : null
  const sgpaMove = latest && previous ? latest.sgpa - previous.sgpa : null

  const withExams = subjects.filter((s) => s.exam).length
  const graded = subjects.filter((s) => s.status === 'graded').length

  /* today, as a card */
  const todayTasks = useMemo(() => sortTasks(tasks.filter((t) => t.date === today)), [tasks, today])
  const todayDone = todayTasks.filter((t) => t.done).length
  const todayPct = todayTasks.length ? Math.round((todayDone / todayTasks.length) * 100) : 0
  const todayShown = todayTasks.slice(0, 6)
  const pctCount = useCountUp(todayPct, 720)

  /* the week strip: same seven days the week view shows */
  const strip = useMemo(() => {
    const days = weekDays(today, state.settings.weekStart)
    return days.map((d) => {
      const dayTasks = sortTasks(tasks.filter((t) => t.date === d))
      const exams = subjects.filter((s) => s.exam === d)
      const done = dayTasks.filter((t) => t.done).length
      return {
        key: d,
        dow: weekdayShort(d),
        num: fromKey(d).getDate(),
        tasks: dayTasks,
        exams,
        done,
        pct: dayTasks.length ? Math.round((done / dayTasks.length) * 100) : 0,
        isToday: d === today
      }
    })
  }, [tasks, subjects, today, state.settings.weekStart])

  /* last seven days of focus, oldest first, for the activity bars */
  const focusWeek = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
    return days.map((d) => {
      const minutes = state.sessions
        .filter((s) => String(s.endedAt || '').slice(0, 10) === d)
        .reduce((a, s) => a + (Number(s.minutes) || 0), 0)
      return { day: d, minutes }
    })
  }, [state.sessions, today])
  const focusMax = Math.max(1, ...focusWeek.map((d) => d.minutes))

  /* where the focus went this week, for the dial on the rail */
  const split = useMemo(() => {
    const entries = Object.entries(totals.bySubject || {})
      .map(([name, minutes]) => ({ name, minutes }))
      .sort((a, b) => b.minutes - a.minutes)
    const top = entries.slice(0, 4)
    const rest = entries.slice(4).reduce((a, e) => a + e.minutes, 0)
    if (rest > 0) top.push({ name: 'Other', minutes: rest })
    const total = top.reduce((a, e) => a + e.minutes, 0)
    return {
      total,
      parts: top.map((e) => {
        const subject = subjects.find((s) => s.name === e.name)
        return {
          ...e,
          pct: total ? Math.round((e.minutes / total) * 100) : 0,
          color: subject ? subjectColor(subject) : 'var(--line-3)'
        }
      })
    }
  }, [totals.bySubject, subjects])

  /* what is coming: exams with a date, then open tasks */
  const upcoming = useMemo(() => {
    const exams = subjects
      .filter((s) => s.exam && s.exam >= today)
      .map((s) => ({ kind: 'exam', at: s.exam, time: s.examTime, title: s.name, color: subjectColor(s), id: 'x-' + s.id, subject: s }))
    const due = sortTasks(tasks.filter((t) => !t.done && t.date >= today))
      .slice(0, 6)
      .map((t) => ({ kind: 'task', at: t.date, time: t.time, title: t.title, color: categoryColor(t.category), id: t.id, task: t }))
    return [...exams, ...due]
      .sort((a, b) => (a.at === b.at ? (a.time || '99:99').localeCompare(b.time || '99:99') : a.at < b.at ? -1 : 1))
      .slice(0, 5)
  }, [subjects, tasks, today])

  const recent = useMemo(
    () =>
      (state.sessions || [])
        .slice()
        .sort((a, b) => String(b.endedAt || '').localeCompare(String(a.endedAt || '')))
        .slice(0, 4),
    [state.sessions]
  )

  const chartRows = isSchool
    ? (marks ? marks.rows.map((r) => ({ label: r.name.slice(0, 6), value: r.pct, full: r.name })) : [])
    : rows.map((r) => ({ label: r.label, value: r.sgpa, full: r.label }))
  const chartMax = isSchool ? 100 : 10
  const chartTarget = target > 0 && target <= chartMax ? target : null

  const weekHours = Math.round((totals.week / 60) * 10) / 10
  const todayHours = Math.round((totals.today / 60) * 10) / 10

  return (
    <div className="view dash">
      <header className="dash-head">
        <div>
          <div className="eyebrow">
            {isSchool
              ? `Class ${state.profile.schoolClass || '—'}${state.profile.board ? ` · ${state.profile.board}` : ''}`
              : `${state.profile.degree || 'College'} · Semester ${state.profile.semester}`}
          </div>
          <h1 className="page-title">Overview</h1>
          <p className="lede">
            {subjects.length
              ? `${subjects.length} subject${subjects.length === 1 ? '' : 's'} this semester, ${credits} credits.`
              : 'Nothing entered yet.'}
            {state.targetExam && state.targetExam.name
              ? ` ${state.targetExam.name}${state.targetExam.date ? `, ${diffDays(state.targetExam.date, today)} days out` : ''}.`
              : ''}
          </p>
        </div>
        <div className="dash-head-r">
          <button className="ghost-btn sm" onClick={() => onView('study')} title="Open the study plan">
            <Icon name="book" size={13} />
            {isSchool ? `Class ${state.profile.schoolClass || '—'}` : `Semester ${state.profile.semester}`}
            <Icon name="right" size={12} />
          </button>
          <button className="primary-btn sm" onClick={onAddSubject}>
            <Icon name="plus" size={13} /> Add subject
          </button>
        </div>
      </header>

      <div className="board">
        <div className="board-main">
          {/* ---- row one: the dial, today, what is next ---- */}
          <div className="board-top">
            <section className="card focus-card" style={{ animationDelay: '0ms' }}>
              <div className="card-head">
                <div>
                  <span className="card-title">Today</span>
                  <span className="card-sub">{todayTasks.length ? `${todayDone} of ${todayTasks.length} done` : 'nothing planned'}</span>
                </div>
                <span className="card-badge mono">{todayTasks.length ? `${todayPct}%` : '—'}</span>
              </div>

              <Gauge pct={todayPct}>
                <strong className="gauge-num mono">{todayTasks.length ? Math.round(pctCount) : '—'}<em>%</em></strong>
                <span className="gauge-cap">of today</span>
              </Gauge>

              <div className="focus-foot">
                <div className="focus-stat">
                  <span className="fs-k">Done</span>
                  <span className="fs-v mono">{todayDone}</span>
                </div>
                <div className="focus-stat">
                  <span className="fs-k">Left</span>
                  <span className="fs-v mono">{todayTasks.length - todayDone}</span>
                </div>
                <button className="focus-go" onClick={() => onFocus({ preset: null })} title="Start a focus session">
                  <Icon name="clock" size={13} /> Focus
                </button>
              </div>
            </section>

            <section className="card today-card" style={{ animationDelay: '60ms' }}>
              <div className="card-head">
                <div>
                  <span className="card-title">On today</span>
                  <span className="card-sub">{todayTasks.length ? `${todayTasks.length} task${todayTasks.length === 1 ? '' : 's'}` : 'clear'}</span>
                </div>
                <button className="link-btn" onClick={() => onView('day')}>
                  Open <Icon name="right" size={11} />
                </button>
              </div>
              {todayShown.length === 0 ? (
                <p className="board-empty">Nothing on today. Add one with Ctrl + K.</p>
              ) : (
                <div className="today-list">
                  {todayShown.map((t) => (
                    <button key={t.id} className={'today-row' + (t.done ? ' is-done' : '')} onClick={() => onOpen(t)}>
                      <span className="today-mark" style={{ background: categoryColor(t.category) }} />
                      <span className="today-main">
                        <b>{t.title}</b>
                        <em>
                          {t.time ? fmtTime(t.time, clock) : 'Anytime'}
                          {t.duration ? ` · ${fmtDuration(t.duration)}` : ''}
                        </em>
                      </span>
                      {t.done ? <span className="today-tick"><Icon name="check" size={10} stroke={2.4} /></span> : null}
                    </button>
                  ))}
                  {todayTasks.length > todayShown.length ? (
                    <button className="today-more" onClick={() => onView('day')}>
                      +{todayTasks.length - todayShown.length} more
                    </button>
                  ) : null}
                </div>
              )}
              <div className="card-foot">
                <span>{todayTasks.length - todayDone} open</span>
                <span>{todayTasks.filter((t) => !t.done && t.priority === 'high').length} high priority</span>
                <span>{todayHours}h focused</span>
              </div>
            </section>

            <section className="card next-card" style={{ animationDelay: '120ms' }}>
              <div className="card-head">
                <div>
                  <span className="card-title">Coming up</span>
                  <span className="card-sub">{upcoming.length ? 'next five' : 'nothing set'}</span>
                </div>
                <button className="link-btn" onClick={() => onView('week')}>
                  Week <Icon name="right" size={11} />
                </button>
              </div>
              {upcoming.length === 0 ? (
                <p className="board-empty">No exams or open tasks ahead.</p>
              ) : (
                <div className="next-list">
                  {upcoming.map((u) => {
                    const away = diffDays(u.at, today)
                    return (
                      <button
                        key={u.id}
                        className="next-row"
                        onClick={() => (u.kind === 'task' ? onOpen(u.task) : onEditSubject(u.subject))}
                      >
                        <span className="next-time mono">{u.time ? fmtTime(u.time, clock) : 'any'}</span>
                        <span className="next-body" style={{ '--tint': u.color }}>
                          <b>{u.title}</b>
                          <em>
                            {u.kind === 'exam' ? 'Exam · ' : ''}
                            {dayLabel(u.at, today)}
                          </em>
                        </span>
                        <span className={'next-when' + (away <= 2 ? ' is-soon' : '')}>{away === 0 ? 'today' : `${away}d`}</span>
                      </button>
                    )
                  })}
                </div>
              )}
              <div className="card-foot">
                <span>{subjects.filter((s) => s.exam && s.exam >= today).length} exams</span>
                <span>{tasks.filter((t) => !t.done && t.date >= today).length} open tasks</span>
                <span>{upcoming.length ? `next ${dayLabel(upcoming[0].at, today)}` : 'nothing ahead'}</span>
              </div>
            </section>
          </div>

          {/* ---- the readout: the four numbers that used to be four tiles ---- */}
          <section className="stats-strip" style={{ animationDelay: '160ms' }}>
            <button className="stat" onClick={() => onView('study')}>
              <span className="stat-k">{isSchool ? 'Average' : 'CGPA'}</span>
              <span className={'stat-v mono' + (cgpa === null ? ' is-empty' : '')}>
                {cgpa !== null ? (isSchool ? `${cgpa.toFixed(1)}%` : cgpa.toFixed(2)) : '—'}
              </span>
              <span className="stat-foot">
                {target > 0 ? (
                  gap !== null ? (
                    <span className={'stat-delta is-' + (gap >= 0 ? 'ok' : 'warn')}>
                      {gap >= 0 ? '+' : ''}
                      {gap.toFixed(2)} vs {target.toFixed(2)}
                    </span>
                  ) : (
                    <span className="stat-delta is-dim">target {target.toFixed(2)}</span>
                  )
                ) : (
                  <span className="stat-delta is-dim">no target set</span>
                )}
                <span className="stat-note">{history ? `${history.count} semester${history.count === 1 ? '' : 's'} on file` : 'add past SGPAs'}</span>
              </span>
            </button>

            <button className="stat" onClick={onRunSetup}>
              <span className="stat-k">{isSchool ? 'Latest marks' : 'SGPA'}</span>
              <span className={'stat-v mono' + (latest ? '' : ' is-empty')}>{latest ? latest.sgpa.toFixed(2) : '—'}</span>
              <span className="stat-foot">
                {sgpaMove !== null ? (
                  <span className={'stat-delta is-' + (sgpaMove >= 0 ? 'ok' : 'warn')}>
                    {sgpaMove >= 0 ? '+' : ''}
                    {sgpaMove.toFixed(2)} vs {previous.label}
                  </span>
                ) : (
                  <span className="stat-delta is-dim">{latest ? 'nothing to compare' : 'no results yet'}</span>
                )}
                <span className="stat-note">{latest ? latest.label : 'add results in setup'}</span>
              </span>
            </button>

            <button className="stat" onClick={() => onView('study')}>
              <span className="stat-k">Credits</span>
              <span className="stat-v mono">{credits}</span>
              <span className="stat-foot">
                <span className="stat-delta is-dim">{subjects.length} subject{subjects.length === 1 ? '' : 's'}</span>
                <span className="stat-note">{graded ? `${graded} graded` : withExams ? `${withExams} with exam dates` : 'this semester'}</span>
              </span>
            </button>

            <button className="stat" onClick={() => onFocus({ preset: null })}>
              <span className="stat-k">Focus, 7 days</span>
              <span className="stat-v mono">{weekHours}h</span>
              <span className="stat-foot">
                <span className={'stat-delta is-' + (totals.today ? 'ok' : 'dim')}>{todayHours}h today</span>
                <span className="stat-note">
                  {recent.length ? 'last ' + dayLabel(String(recent[0].endedAt || '').slice(0, 10), today) : 'no sessions logged'}
                </span>
              </span>
            </button>
          </section>

          {/* ---- the week, as a timeline of blocks ---- */}
          <section className="card week-card" style={{ animationDelay: '200ms' }}>
            <div className="card-head">
              <div>
                <span className="card-title">This week</span>
                <span className="card-sub">
                  {strip.reduce((a, d) => a + d.tasks.length, 0)} tasks, {strip.reduce((a, d) => a + d.done, 0)} done
                </span>
              </div>
              <button className="link-btn" onClick={() => onView('week')}>
                Full week <Icon name="right" size={11} />
              </button>
            </div>
            <div className="week-strip">
              {strip.map((d) => (
                <div key={d.key} className={'strip-col' + (d.isToday ? ' is-today' : '')}>
                  <div className="strip-head">
                    <span className="strip-dow">{d.dow}</span>
                    <span className="strip-num mono">{d.num}</span>
                    <span className="strip-count mono">{d.tasks.length ? `${d.done}/${d.tasks.length}` : '—'}</span>
                  </div>
                  <div className="strip-bar">
                    <span style={{ width: `${d.pct}%` }} />
                  </div>
                  <div className="strip-body">
                    {d.exams.map((e) => (
                      <button key={e.id} className="strip-block is-exam" onClick={() => onEditSubject(e)} style={{ '--tint': 'var(--warn)' }}>
                        <b>{e.name}</b>
                        <em>exam</em>
                      </button>
                    ))}
                    {d.tasks.length === 0 && d.exams.length === 0 ? <span className="strip-empty">—</span> : null}
                    {d.tasks.slice(0, 4).map((t) => (
                      <button
                        key={t.id}
                        className={'strip-block' + (t.done ? ' is-done' : '')}
                        onClick={() => onOpen(t)}
                        style={{ '--tint': categoryColor(t.category) }}
                      >
                        <span className="strip-time mono">{t.time ? fmtTime(t.time, clock) : 'any'}</span>
                        <b>{t.title}</b>
                      </button>
                    ))}
                    {d.tasks.length > 4 ? (
                      <button className="strip-more" onClick={() => onView('week')}>
                        +{d.tasks.length - 4}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* ---- the rail ---- */}
        <aside className="board-rail">
          <section className="panel activity-panel" style={{ animationDelay: '80ms' }}>
            <div className="panel-head">
              <span className="panel-title">Activity</span>
              <span className="panel-note mono">7 days</span>
            </div>
            <div className="activity-top">
              <span className="activity-big mono">{weekHours}h</span>
              <span className="activity-tag">{todayHours ? `+${todayHours}h today` : 'nothing today'}</span>
            </div>
            <div className="activity-bars">
              {focusWeek.map((d) => (
                <div className="abar-col" key={d.day} title={`${dayLabel(d.day, today)}: ${d.minutes}m`}>
                  <span className="abar" style={{ height: `${Math.max(4, (d.minutes / focusMax) * 100)}%` }} data-today={d.day === today ? 'y' : 'n'} />
                  <span className="abar-k">{weekdayShort(d.day).slice(0, 2)}</span>
                  <span className="abar-v mono">{d.minutes ? `${d.minutes}m` : '0'}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel split-panel" style={{ animationDelay: '120ms' }}>
            <div className="panel-head">
              <span className="panel-title">Focus split</span>
              <span className="panel-note">this week</span>
            </div>
            {split.total === 0 ? (
              <p className="board-empty">No focus logged this week. Press F to start one.</p>
            ) : (
              <div className="split">
                <Donut parts={split.parts} total={split.total} />
                <div className="split-legend">
                  {split.parts.map((p) => (
                    <div className="split-row" key={p.name}>
                      <i style={{ background: p.color }} />
                      <span className="split-name">{p.name}</span>
                      <span className="split-pct mono">{p.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="panel" style={{ animationDelay: '160ms' }}>
            <div className="panel-head">
              <span className="panel-title">Semester</span>
              <span className="panel-note">{isSchool ? `Class ${state.profile.schoolClass || '—'}` : `${state.profile.degree || 'College'}`}</span>
            </div>
            <div className="sem-pills">
              {SEMESTERS.map((n) => {
                const rec = state.curriculum[String(n)]
                const has = rec && rec.subjects && rec.subjects.length
                return (
                  <button
                    key={n}
                    className={'sem-pill' + (state.profile.semester === n ? ' is-active' : '') + (has ? ' has-data' : '')}
                    onClick={() => onSetSemester(n)}
                    title={has ? `${rec.subjects.length} subjects` : 'Empty - add subjects when you get there'}
                  >
                    {n}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="panel" style={{ animationDelay: '200ms' }}>
            <div className="panel-head">
              <span className="panel-title">What this semester needs</span>
            </div>
            {insight.required ? (
              <>
                <div className="panel-big">
                  {isSchool ? `${insight.required.needed.toFixed(1)}%` : insight.required.needed.toFixed(2)}
                  <span>{isSchool ? 'average needed' : 'SGPA needed'}</span>
                </div>
                <p className="panel-line">
                  You are at <b>{isSchool ? `${insight.required.have.toFixed(1)}%` : insight.required.have.toFixed(2)}</b> over{' '}
                  {insight.required.count} {isSchool ? 'subjects' : 'semesters'}, target <b>{isSchool ? `${target.toFixed(0)}%` : target.toFixed(2)}</b>.
                </p>
              </>
            ) : (
              <p className="panel-line dim">
                Add past {isSchool ? 'marks' : 'SGPAs'} and this works out what the next exam has to be.
              </p>
            )}
          </section>

          <section className="panel" style={{ animationDelay: '240ms' }}>
            <div className="panel-head">
              <span className="panel-title">Recent focus</span>
              <button className="icon-btn xs" onClick={() => onFocus({ preset: null })} aria-label="Start a focus session">
                <Icon name="plus" size={12} />
              </button>
            </div>
            {recent.length === 0 ? (
              <p className="board-empty">No sessions yet. Press F to start one.</p>
            ) : (
              <div className="up-list">
                {recent.map((s) => (
                  <div className="up-row is-static" key={s.id}>
                    <span className="up-dot is-quiet">
                      <Icon name="clock" size={11} />
                    </span>
                    <span className="up-main">
                      <b>{s.subject || s.project || 'Focus session'}</b>
                      <em>{dayLabel(String(s.endedAt || '').slice(0, 10), today)}</em>
                    </span>
                    <span className="up-when">{s.minutes}m</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* ---- the academic record, below the board ---- */}
      <div className="dash-record">
        <section className="card chart-card">
          <div className="card-head">
            <div>
              <span className="card-title">{isSchool ? 'Marks by subject' : 'SGPA by semester'}</span>
              <span className="card-sub">{isSchool ? 'percent, as entered' : 'out of 10, as entered'}</span>
            </div>
            {chartTarget !== null ? (
              <span className="chart-key">
                <i /> target {isSchool ? `${chartTarget.toFixed(0)}%` : chartTarget.toFixed(2)}
              </span>
            ) : null}
          </div>
          {chartRows.length ? (
            <div className="chart">
              <div className="chart-plot">
                {chartTarget !== null ? (
                  <div className="chart-target" style={{ bottom: `${(chartTarget / chartMax) * 100}%` }} />
                ) : null}
                {chartRows.map((r) => (
                  <div className="chart-col" key={r.full} title={`${r.full}: ${r.value}`}>
                    <span className="chart-val mono">{isSchool ? Math.round(r.value) : Number(r.value).toFixed(1)}</span>
                    <span
                      className={'chart-bar' + (r.value >= chartMax * 0.9 ? ' is-top' : '')}
                      style={{ height: `${Math.max(4, (Math.max(0, Math.min(chartMax, r.value)) / chartMax) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="chart-axis">
                {chartRows.map((r) => (
                  <span className="chart-lab" key={r.full}>{r.label}</span>
                ))}
              </div>
              <div className="chart-foot">
                <span>
                  Lowest <b className="mono">{isSchool ? `${Math.min(...chartRows.map((r) => r.value)).toFixed(0)}%` : Math.min(...chartRows.map((r) => r.value)).toFixed(2)}</b>
                </span>
                <span>
                  Highest <b className="mono">{isSchool ? `${Math.max(...chartRows.map((r) => r.value)).toFixed(0)}%` : Math.max(...chartRows.map((r) => r.value)).toFixed(2)}</b>
                </span>
              </div>
            </div>
          ) : (
            <EmptyState
              icon="chart"
              title={isSchool ? 'No marks on file' : 'No SGPAs on file'}
              body={isSchool ? 'Enter your subject marks and they chart here.' : 'Enter past SGPAs and they chart here.'}
              action={
                <button className="ghost-btn sm" onClick={onRunSetup}>
                  <Icon name="plus" size={12} /> Add past results
                </button>
              }
            />
          )}
        </section>

        <section className="card table-card">
          <div className="card-head">
            <div>
              <span className="card-title">Subjects &amp; marks</span>
              <span className="card-sub">{credits} credits this semester</span>
            </div>
            <button className="ghost-btn sm" onClick={onAddSubject}>
              <Icon name="plus" size={12} /> Add
            </button>
          </div>
          {subjects.length === 0 ? (
            <EmptyState
              icon="list"
              title="No subjects yet"
              body="Add the subjects you are taking. Credits weight the study plan."
              action={
                <button className="ghost-btn sm" onClick={onAddSubject}>
                  Add a subject
                </button>
              }
            />
          ) : (
            <div className="dtable">
              <div className="dtable-head">
                <span>Subject</span>
                <span>Credits</span>
                <span>Exam</span>
                <span>Marks</span>
                <span>Focus</span>
                <span />
              </div>
              {subjects.map((s) => {
                const minutes = totals.bySubject[s.name] || 0
                const days = s.exam ? diffDays(s.exam, today) : null
                return (
                  <div className="dtable-row" key={s.id}>
                    <span className="dtable-subj">
                      <i style={{ background: subjectColor(s) }} />
                      <span>
                        <b>{s.name}</b>
                        <em>{s.code || s.full}</em>
                      </span>
                    </span>
                    <span className="mono">{s.credits}</span>
                    <span className={days !== null && days >= 0 && days <= 2 ? 'is-soon' : ''}>
                      {s.exam ? (days === 0 ? 'today' : `${dayLabel(s.exam, today)}`) : '—'}
                    </span>
                    <span className="mono">{s.status === 'graded' ? s.grade || '—' : '—'}</span>
                    <span className="mono">{minutes ? `${minutes}m` : '—'}</span>
                    <span className="dtable-tools">
                      <button className="icon-btn xs" onClick={() => onFocus(s)} aria-label={`Focus on ${s.name}`}>
                        <Icon name="clock" size={12} />
                      </button>
                      <button className="icon-btn xs" onClick={() => onEditSubject(s)} aria-label={`Edit ${s.name}`}>
                        <Icon name="list" size={12} />
                      </button>
                      <button className="icon-btn xs" onClick={() => onDeleteSubject(s)} aria-label={`Delete ${s.name}`}>
                        <Icon name="trash" size={12} />
                      </button>
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

// The focus dial on the rail: four arcs, no labels inside, the legend does
// the naming.
function Donut({ parts, total }) {
  const size = 108
  const stroke = 13
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  let at = 0
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="donut-track" strokeWidth={stroke} fill="none" />
        {parts.map((p) => {
          const len = (p.pct / 100) * c
          const dash = `${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`
          const offset = -at
          at += len
          return (
            <circle
              key={p.name}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={p.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={dash}
              strokeDashoffset={offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              strokeLinecap="butt"
            />
          )
        })}
      </svg>
      <div className="donut-in">
        <strong className="mono">{Math.round(total / 60)}</strong>
        <span>hours</span>
      </div>
    </div>
  )
}
