import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { Check, EmptyState, TaskRow } from './TaskItem.jsx'
import { dayStats, isOverdue, sortTasks, upcoming } from '../lib/model.mjs'
import { dayLabel, fmtTime, fromKey, greeting, isoWeek, monthName, pad, relUntil, todayKey, weekdayLong } from '../lib/dates.mjs'
import { examRangeOn } from '../lib/exams.mjs'

export default function DayView({
  dateKey,
  tasks,
  subjects,
  name,
  routine,
  settings,
  now,
  onToggle,
  onOpen,
  onAdd,
  onToggleRoutine,
  onAddRoutine,
  onRemoveRoutine,
  onFocus,
  onStudy,
  targetExam = null,
  selectedId
}) {
  const clock = settings.clock
  const today = todayKey(now)
  const isToday = dateKey === today
  const stats = dayStats(tasks, dateKey)
  const dayTasks = tasks.filter((t) => t.date === dateKey)
  const timed = sortTasks(dayTasks.filter((t) => t.time))
  const anytime = sortTasks(dayTasks.filter((t) => !t.time))
  const period = examRangeOn(targetExam, dateKey)
  const examTasks = dayTasks.filter((t) => t.kind === 'exam')
  const subjectExams = (subjects || []).filter(
    (s) => s.exam === dateKey && !examTasks.some((t) => String(t.subject || '').toLowerCase() === String(s.name || '').toLowerCase())
  )
  const next = upcoming(tasks, now)
  const overdue = isToday ? sortTasks(tasks.filter((t) => isOverdue(t, now))).slice(0, 3) : []
  const [newStep, setNewStep] = useState('')
  const routineDone = routine.filter((r) => r.doneDate === dateKey).length

  const hours = useMemo(() => {
    const hs = timed.map((t) => Number(t.time.slice(0, 2)))
    let start = hs.length ? Math.min(...hs) : 9
    let end = hs.length ? Math.max(...hs) : 18
    start = Math.max(0, Math.min(start - 1, 9))
    end = Math.min(23, Math.max(end + 1, 19))
    const out = []
    for (let h = start; h <= end; h++) out.push(h)
    return out
  }, [timed])

  const d = fromKey(dateKey)

  return (
    <div className="view day-view">
      <section className="card day-strip">
        <div className="day-strip-l">
          <span className="dt">
            {weekdayLong(dateKey)}, {d.getDate()} {monthName(dateKey)}
          </span>
          <span className="dm">
            {greeting(now)}
            {name ? `, ${name}` : ''}.{' '}
            {stats.open
              ? `${stats.open} left${stats.highLeft ? `, ${stats.highLeft} high priority` : ''}.`
              : stats.total
                ? 'Everything here is done.'
                : 'Nothing on the list yet.'}{' '}
            Week {isoWeek(dateKey)}.
          </span>
        </div>
        <div className="cell">
          <span className="cell-k">Done</span>
          <span className="cell-v">
            <b>
              {stats.done}/{stats.total}
            </b>
            <em>{stats.pct}%</em>
          </span>
        </div>
        <div className="cell">
          <span className="cell-k">Timed blocks</span>
          <span className="cell-v">
            <b>{timed.length}</b>
            <em>{anytime.length} anytime</em>
          </span>
        </div>
        <div className="cell">
          <span className="cell-k">High left</span>
          <span className="cell-v">
            <b>{stats.highLeft}</b>
            <em>{overdue.length ? `${overdue.length} overdue` : 'on time'}</em>
          </span>
        </div>
        <div className="cell">
          <button className="mini-btn is-solid" onClick={() => onFocus({ preset: null })}>
            <Icon name="clock" size={11} /> Focus
          </button>
        </div>
      </section>

      {examTasks.length || subjectExams.length || period ? (
        <section className="day-exams">
          {period ? (
            <div className="day-exam is-period">
              <span className="day-exam-tag">exam period</span>
              <span className="day-exam-name">{period.name}</span>
              <span className="day-exam-time mono">
                {period.total > 1 ? `day ${period.day} of ${period.total}` : 'today'}
              </span>
            </div>
          ) : null}
          {examTasks.map((t) => (
            <button className="day-exam" key={t.id} onClick={() => onOpen(t)}>
              <span className="day-exam-tag">exam</span>
              <span className="day-exam-name">{t.title}</span>
              <span className="day-exam-time mono">{t.time ? fmtTime(t.time, clock) : 'no time'}</span>
            </button>
          ))}
          {subjectExams.map((s) => (
            <div className="day-exam is-subject" key={s.id}>
              <span className="day-exam-tag">exam</span>
              <span className="day-exam-name">{s.name}</span>
              <span className="day-exam-time mono">{s.examTime ? fmtTime(s.examTime, clock) : 'no time'}</span>
            </div>
          ))}
        </section>
      ) : null}

      <div className="day-body">
        <div className="day-main">
          {next ? (
            <section className="upnext" onClick={() => onOpen(next)} role="button" tabIndex={0}>
              <div className="upnext-time">
                <span className="mono">
                  {next.time ? fmtTime(next.time, clock).replace(/\s?(am|pm)$/i, '') : '—'}
                  {next.time && /am|pm/i.test(fmtTime(next.time, clock)) ? (
                    <em>{fmtTime(next.time, clock).trim().slice(-2)}</em>
                  ) : null}
                </span>
                <span className="upnext-in">
                  {next.date === today
                    ? relUntil(new Date(`${next.date}T${next.time || '09:00'}:00`).getTime(), now.getTime())
                    : dayLabel(next.date, today)}
                </span>
              </div>
              <div className="upnext-body">
                <div className="upnext-label">Up next</div>
                <div className="upnext-title">{next.title}</div>
                <div className="upnext-meta">
                  <span className="cat">
                    <i style={{ background: 'var(--accent)' }} />
                    {next.subject || next.category}
                  </span>
                  {next.duration ? <span className="dim">{next.duration}m</span> : null}
                  {next.priority === 'high' ? <span className="tag-high">high</span> : null}
                </div>
              </div>
              <div className="upnext-actions">
                <button
                  className="primary-btn sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggle(next.id)
                  }}
                >
                  <Icon name="check" size={11} /> Done
                </button>
                <button
                  className="ghost-btn sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    onFocus(next)
                  }}
                >
                  Focus
                </button>
              </div>
            </section>
          ) : (
            <section className="upnext is-empty">
              <div className="upnext-body">
                <div className="upnext-label">Up next</div>
                <div className="upnext-title">Nothing scheduled ahead</div>
                <div className="upnext-meta dim">Add a task with Ctrl+K, or plan tomorrow.</div>
              </div>
            </section>
          )}

          <section className="card timeline-card">
            <div className="card-head">
              <span className="card-title">Timeline</span>
              <span className="card-note">
                {timed.length} timed · {stats.total} on the day
              </span>
            </div>
            {timed.length === 0 ? (
              <EmptyState
                icon="clock"
                title="No timed tasks"
                body="Give a task a time and it lands on the timeline."
                action={
                  <button className="ghost-btn sm" onClick={() => onAdd(dateKey)}>
                    <Icon name="plus" size={11} /> Add one
                  </button>
                }
              />
            ) : (
              <div className="timeline-scroll">
                <div className="timeline">
                  {hours.map((h) => {
                    const slotTasks = timed.filter((t) => Number(t.time.slice(0, 2)) === h)
                    const isNow = isToday && h === now.getHours()
                    return (
                      <div key={h} className={'hour' + (isNow ? ' is-now' : '') + (slotTasks.length ? ' has-tasks' : '')}>
                        <div className="hour-label mono">{fmtTime(`${pad(h)}:00`, clock)}</div>
                        <div className="hour-slot">
                          {slotTasks.map((t) => (
                            <TaskRow key={t.id} task={t} clock={clock} now={now} onToggle={onToggle} onOpen={onOpen} selected={selectedId === t.id} />
                          ))}
                          {isNow ? (
                            <div className="now-line">
                              <span className="now-dot" />
                              <span className="now-time mono">{fmtTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`, clock)}</span>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="day-side">
          {overdue.length ? (
            <section className="card">
              <div className="card-head">
                <span className="card-title">Overdue</span>
                <span className="card-note">{overdue.length}</span>
              </div>
              <div className="rows">
                {overdue.map((t) => (
                  <div className="row" key={t.id} onClick={() => onOpen(t)}>
                    <Check done={t.done} onToggle={() => onToggle(t.id)} />
                    <span className="row-title">{t.title}</span>
                    <span className="row-tag is-high">{dayLabel(t.date, today)}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="card is-grow">
            <div className="card-head">
              <span className="card-title">Anytime</span>
              <span className="card-note">{anytime.length}</span>
            </div>
            <div className="rows is-scroll">
              {anytime.length === 0 ? <p className="empty-line">No untimed tasks on this day.</p> : null}
              {anytime.map((t) => (
                <TaskRow key={t.id} task={t} clock={clock} now={now} onToggle={onToggle} onOpen={onOpen} selected={selectedId === t.id} />
              ))}
            </div>
          </section>

          {isToday ? (
            <section className="card">
              <div className="card-head">
                <span className="card-title">Routine</span>
                <span className="card-note">
                  {routineDone}/{routine.length}
                </span>
              </div>
              <div className="routine">
                {routine.map((r) => (
                  <div key={r.id} className={'routine-row' + (r.doneDate === dateKey ? ' is-done' : '')}>
                    <Check done={r.doneDate === dateKey} onToggle={() => onToggleRoutine(r.id)} label="Toggle step" />
                    <span className="routine-label">{r.label}</span>
                    <button className="row-x" onClick={() => onRemoveRoutine(r.id)} aria-label="Remove step">
                      <Icon name="close" size={9} />
                    </button>
                  </div>
                ))}
              </div>
              {routine.length === 0 ? <p className="empty-line">No steps yet. Add the first one below.</p> : null}
              <form
                className="routine-add"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newStep.trim()) return
                  onAddRoutine(newStep.trim())
                  setNewStep('')
                }}
              >
                <input value={newStep} onChange={(e) => setNewStep(e.target.value)} placeholder="Add a step" aria-label="Add a routine step" />
                <button className="icon-btn xs" type="submit" aria-label="Add step">
                  <Icon name="plus" size={11} />
                </button>
              </form>
            </section>
          ) : null}

          <button className="ghost-btn wide" onClick={() => onAdd(dateKey)}>
            <Icon name="plus" size={12} /> Add to this day
          </button>
        </aside>
      </div>
    </div>
  )
}
