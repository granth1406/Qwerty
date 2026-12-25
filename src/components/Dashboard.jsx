import React, { useMemo } from 'react'
import Icon from './Icon.jsx'
import { EmptyState } from './TaskItem.jsx'
import { focusTotals, sortTasks } from '../lib/model.mjs'
import { SEMESTERS, historyAverage, marksAverage, planInsight } from '../lib/academics.mjs'
import { subjectColor } from '../lib/subjects.mjs'
import { addDays, dayLabel, diffDays, fmtTime, fromKey, monthName, todayKey } from '../lib/dates.mjs'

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

  /* last seven days of focus, oldest first, for the small chart */
  const focusWeek = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
    return days.map((d) => {
      const minutes = state.sessions
        .filter((s) => String(s.endedAt || '').slice(0, 10) === d)
        .reduce((a, s) => a + (Number(s.minutes) || 0), 0)
      return { day: d, minutes }
    })
  }, [state.sessions, today])
  const focusMax = Math.max(60, ...focusWeek.map((d) => d.minutes))

  /* what is coming: exams with a date, then open tasks */
  const upcoming = useMemo(() => {
    const exams = subjects
      .filter((s) => s.exam && s.exam >= today)
      .map((s) => ({ kind: 'exam', at: s.exam, time: s.examTime, title: s.name, color: subjectColor(s), id: 'x-' + s.id, subject: s }))
    const due = sortTasks(tasks.filter((t) => !t.done && t.date >= today))
      .slice(0, 6)
      .map((t) => ({ kind: 'task', at: t.date, time: t.time, title: t.title, color: 'var(--line-3)', id: t.id, task: t }))
    return [...exams, ...due]
      .sort((a, b) => (a.at === b.at ? (a.time || '99:99').localeCompare(b.time || '99:99') : a.at < b.at ? -1 : 1))
      .slice(0, 6)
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
          <button className="pill-btn" onClick={() => onView('study')} title="Open the study plan">
            <Icon name="book" size={13} />
            {isSchool ? `Class ${state.profile.schoolClass || '—'}` : `Semester ${state.profile.semester}`}
            <Icon name="right" size={12} />
          </button>
          <button className="pill-btn is-solid" onClick={onAddSubject}>
            <Icon name="plus" size={13} /> Add subject
          </button>
        </div>
      </header>

      <section className="tiles">
        <Tile
          n={1}
          icon="trend"
          label={isSchool ? 'Average' : 'CGPA'}
          value={cgpa !== null ? (isSchool ? `${cgpa.toFixed(1)}%` : cgpa.toFixed(2)) : '—'}
          foot={
            target > 0
              ? gap !== null
                ? { text: `${gap >= 0 ? '+' : ''}${gap.toFixed(2)} vs target ${target.toFixed(2)}`, tone: gap >= 0 ? 'ok' : 'warn' }
                : { text: `target ${target.toFixed(2)}`, tone: 'dim' }
              : { text: 'no target set', tone: 'dim' }
          }
          sub={history ? `${history.count} semester${history.count === 1 ? '' : 's'} on file` : 'add past SGPAs'}
          onClick={() => onView('study')}
        />
        <Tile
          n={2}
          icon="spark"
          label={isSchool ? 'Latest marks' : 'SGPA'}
          value={latest ? latest.sgpa.toFixed(2) : '—'}
          foot={
            sgpaMove !== null
              ? { text: `${sgpaMove >= 0 ? '+' : ''}${sgpaMove.toFixed(2)} vs ${previous.label}`, tone: sgpaMove >= 0 ? 'ok' : 'warn' }
              : latest
                ? { text: 'no earlier semester to compare', tone: 'dim' }
                : { text: 'no results yet', tone: 'dim' }
          }
          sub={latest ? latest.label : 'add results in setup'}
          onClick={onRunSetup}
        />
        <Tile
          n={3}
          icon="list"
          label="Credits"
          value={String(credits)}
          foot={{ text: `${subjects.length} subject${subjects.length === 1 ? '' : 's'}`, tone: 'dim' }}
          sub={graded ? `${graded} graded` : withExams ? `${withExams} with exam dates` : 'this semester'}
          onClick={() => onView('study')}
        />
        <Tile
          n={4}
          icon="clock"
          label="Focus this week"
          value={`${Math.round((totals.week / 60) * 10) / 10}h`}
          foot={{ text: `${Math.round((totals.today / 60) * 10) / 10}h today`, tone: totals.today ? 'ok' : 'dim' }}
          sub={recent.length ? 'last session ' + dayLabel(String(recent[0].endedAt || '').slice(0, 10), today) : 'no sessions logged'}
          onClick={() => onFocus({ preset: null })}
        />
      </section>

      <div className="dash-grid">
        <div className="dash-main">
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
                    {isSchool ? 'Lowest' : 'Lowest'} <b className="mono">{isSchool ? `${Math.min(...chartRows.map((r) => r.value)).toFixed(0)}%` : Math.min(...chartRows.map((r) => r.value)).toFixed(2)}</b>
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

          <section className="card chart-card is-small">
            <div className="card-head">
              <div>
                <span className="card-title">Focus, last 7 days</span>
                <span className="card-sub">minutes logged</span>
              </div>
              <span className="card-sub mono">{totals.week}m</span>
            </div>
            <div className="spark">
              {focusWeek.map((d) => (
                <div className="spark-col" key={d.day} title={`${dayLabel(d.day, today)}: ${d.minutes}m`}>
                  <span className="spark-bar" style={{ height: `${Math.max(3, (d.minutes / focusMax) * 100)}%` }} data-today={d.day === today ? 'y' : 'n'} />
                  <span className="spark-lab">{fromKey(d.day).getDate()}</span>
                </div>
              ))}
            </div>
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

        <aside className="dash-side">
          <section className="panel">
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

          <section className="panel">
            <div className="panel-head">
              <span className="panel-title">Upcoming</span>
              <button className="icon-btn xs" onClick={() => onView('tasks')} aria-label="All tasks">
                <Icon name="right" size={12} />
              </button>
            </div>
            {upcoming.length === 0 ? (
              <p className="empty-hint">Nothing scheduled. Add a task with Ctrl + K.</p>
            ) : (
              <div className="up-list">
                {upcoming.map((u) => (
                  <button
                    key={u.id}
                    className="up-row"
                    onClick={() => (u.kind === 'task' ? onOpen(u.task) : onEditSubject(u.subject))}
                  >
                    <span className="up-dot" style={{ background: u.color }}>
                      <Icon name={u.kind === 'exam' ? 'flag' : 'check'} size={11} />
                    </span>
                    <span className="up-main">
                      <b>{u.title}</b>
                      <em>
                        {dayLabel(u.at, today)}
                        {u.time ? ` · ${fmtTime(u.time, clock)}` : ''}
                        {u.kind === 'exam' ? ' · exam' : ''}
                      </em>
                    </span>
                    <span className={'up-when' + (diffDays(u.at, today) <= 2 ? ' is-soon' : '')}>
                      {diffDays(u.at, today) === 0 ? 'today' : diffDays(u.at, today) === 1 ? '1d' : `${diffDays(u.at, today)}d`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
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

          <section className="panel">
            <div className="panel-head">
              <span className="panel-title">Recent focus</span>
              <button className="icon-btn xs" onClick={() => onFocus({ preset: null })} aria-label="Start a focus session">
                <Icon name="plus" size={12} />
              </button>
            </div>
            {recent.length === 0 ? (
              <p className="empty-hint">No sessions yet. Press F to start one.</p>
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
    </div>
  )
}

function Tile({ n, icon, label, value, foot, sub, onClick }) {
  return (
    <button className={'tile tile-' + n} onClick={onClick}>
      <span className="tile-ico">
        <Icon name={icon} size={13} />
      </span>
      <span className="tile-label">{label}</span>
      <span className={'tile-value' + (value === '—' ? ' is-empty' : '')}>{value}</span>
      <span className="tile-foot">
        <span className={'tile-delta is-' + foot.tone}>{foot.text}</span>
        <span className="tile-sub">{sub}</span>
      </span>
    </button>
  )
}
