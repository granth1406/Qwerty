import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import ProgressRing from './ProgressRing.jsx'
import { Check, EmptyState, TaskRow } from './TaskItem.jsx'
import { dayStats, isOverdue, sortTasks, upcoming } from '../lib/model.mjs'
import { dayLabel, fmtTime, fromKey, greeting, isoWeek, monthName, pad, relUntil, todayKey, weekdayLong } from '../lib/dates.mjs'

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
  selectedId
}) {
  const clock = settings.clock
  const today = todayKey(now)
  const isToday = dateKey === today
  const stats = dayStats(tasks, dateKey)
  const dayTasks = tasks.filter((t) => t.date === dateKey)
  const timed = sortTasks(dayTasks.filter((t) => t.time))
  const anytime = sortTasks(dayTasks.filter((t) => !t.time))
  const next = upcoming(tasks, now)
  const overdue = isToday ? sortTasks(tasks.filter((t) => isOverdue(t, now))).slice(0, 3) : []
  const [newStep, setNewStep] = useState('')
  const routineDone = routine.filter((r) => r.doneDate === dateKey).length

  const exams = useMemo(
    () =>
      subjects
        .filter((s) => s.exam && s.exam >= today)
        .sort((a, b) => (a.exam < b.exam ? -1 : 1))
        .slice(0, 3),
    [subjects, today]
  )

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
      <header className="day-head">
        <div className="day-head-l">
          <div className="eyebrow">
            {weekdayLong(dateKey)} <span className="dot-sep">·</span> Week {isoWeek(dateKey)}
          </div>
          <h1 className="day-title">
            <span className="day-num">{d.getDate()}</span>
            <span className="day-mon">
              {monthName(dateKey)} {d.getFullYear()}
            </span>
          </h1>
          <p className="lede">
            {greeting(now)}
            {name ? `, ${name}` : ''}.{' '}
            {stats.open
              ? `${stats.open} left today${stats.highLeft ? `, ${stats.highLeft} high priority` : ''}.`
              : stats.total
              ? 'Everything here is done.'
              : 'Nothing on the list yet.'}
          </p>
          {exams.length ? (
            <div className="exam-strip">
              {exams.map((s) => {
                const days = Math.round((fromKey(s.exam) - fromKey(today)) / 86400000)
                return (
                  <button key={s.id} className={'exam-chip' + (days <= 2 ? ' is-soon' : '')} onClick={() => onStudy(s)}>
                    <span className="exam-chip-name">{s.name}</span>
                    <span className="exam-chip-days">{days === 0 ? 'today' : days === 1 ? 'tomorrow' : `${days} days`}</span>
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
        <div className="day-head-r">
          <ProgressRing pct={stats.pct} label={stats.pct} sub={`${stats.done}/${stats.total} done`} />
        </div>
      </header>

      {overdue.length ? (
        <section className="overdue">
          <div className="overdue-head">
            <Icon name="bell" size={13} /> Overdue
          </div>
          {overdue.map((t) => (
            <div key={t.id} className="overdue-row" onClick={() => onOpen(t)}>
              <Check done={t.done} onToggle={() => onToggle(t.id)} />
              <span className="overdue-title">{t.title}</span>
              <span className="overdue-when">{dayLabel(t.date, today)}</span>
            </div>
          ))}
        </section>
      ) : null}

      <div className="day-grid">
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
                  <Icon name="check" size={12} /> Done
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

          {anytime.length ? (
            <section className="anytime">
              <div className="section-label">Anytime</div>
              {anytime.map((t) => (
                <TaskRow key={t.id} task={t} clock={clock} now={now} onToggle={onToggle} onOpen={onOpen} selected={selectedId === t.id} />
              ))}
            </section>
          ) : null}

          <section className="timeline-wrap">
            <div className="section-label">Timeline</div>
            {timed.length === 0 ? (
              <EmptyState
                icon="clock"
                title="No timed tasks"
                body="Give a task a time and it lands on the timeline."
                action={
                  <button className="ghost-btn sm" onClick={() => onAdd(dateKey)}>
                    <Icon name="plus" size={12} /> Add one
                  </button>
                }
              />
            ) : (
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
            )}
          </section>
        </div>

        <aside className="day-side">
          {isToday ? (
            <section className="card">
              <div className="card-head">
                <span className="card-title">Morning routine</span>
                <span className="card-sub mono">
                  {routineDone}/{routine.length}
                </span>
              </div>
              <div className="routine">
                {routine.map((r) => (
                  <div key={r.id} className={'routine-row' + (r.doneDate === dateKey ? ' is-done' : '')}>
                    <Check done={r.doneDate === dateKey} onToggle={() => onToggleRoutine(r.id)} label="Toggle step" />
                    <span className="routine-label">{r.label}</span>
                    <button className="row-x" onClick={() => onRemoveRoutine(r.id)} aria-label="Remove step">
                      <Icon name="close" size={10} />
                    </button>
                  </div>
                ))}
              </div>
              {routine.length === 0 ? (
                <p className="empty-hint">No steps yet. Add the first one below.</p>
              ) : null}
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
                  <Icon name="plus" size={12} />
                </button>
              </form>
            </section>
          ) : null}

          <section className="card">
            <div className="card-head">
              <span className="card-title">{isToday ? 'Today at a glance' : 'This day'}</span>
            </div>
            <div className="stat-rows">
              <div className="stat-row">
                <span>Tasks</span>
                <span className="mono">
                  {stats.done}/{stats.total}
                </span>
              </div>
              <div className="stat-row">
                <span>High priority left</span>
                <span className="mono">{stats.highLeft}</span>
              </div>
              <div className="stat-row">
                <span>Timed blocks</span>
                <span className="mono">{timed.length}</span>
              </div>
            </div>
            <button className="ghost-btn wide" onClick={() => onAdd(dateKey)}>
              <Icon name="plus" size={13} /> Add to this day
            </button>
          </section>
        </aside>
      </div>
    </div>
  )
}
