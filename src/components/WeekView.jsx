import React from 'react'
import Icon from './Icon.jsx'
import { TaskChip } from './TaskItem.jsx'
import { dayStats, sortTasks } from '../lib/model.mjs'
import { fromKey, monthName, todayKey, weekDays, weekdayShort, isoWeek } from '../lib/dates.mjs'

export default function WeekView({ dateKey, tasks, subjects = [], settings, now, onOpen, onToggle, onAdd, selectedId }) {
  const today = todayKey(now)
  const days = weekDays(dateKey, settings.weekStart)
  const total = days.reduce((a, d) => a + tasks.filter((t) => t.date === d).length, 0)
  const done = days.reduce((a, d) => a + tasks.filter((t) => t.date === d && t.done).length, 0)

  return (
    <div className="view week-view">
      <header className="page-head">
        <div>
          <div className="eyebrow">Week {isoWeek(dateKey)}</div>
          <h1 className="page-title">
            {fromKey(days[0]).getDate()} {monthName(days[0])} – {fromKey(days[6]).getDate()} {monthName(days[6])}
          </h1>
          <p className="lede">
            {total} tasks <span className="dot-sep">·</span> {done} done <span className="dot-sep">·</span> {total - done} open
          </p>
        </div>
      </header>

      <div className="week-grid">
        {days.map((d) => {
          const dayTasks = sortTasks(tasks.filter((t) => t.date === d))
          const stats = dayStats(tasks, d)
          const isToday = d === today
          const exams = subjects.filter((s) => s.exam === d)
          return (
            <div key={d} className={'wcol' + (isToday ? ' is-today' : '')}>
              <div className="wcol-head">
                <span className="wcol-dow">{weekdayShort(d)}</span>
                <span className="wcol-day mono">{fromKey(d).getDate()}</span>
                <button className="icon-btn xs wcol-add" onClick={() => onAdd(d)} aria-label={`Add task on ${d}`}>
                  <Icon name="plus" size={11} />
                </button>
              </div>
              {exams.length ? <div className="wexam">{exams.map((e) => `${e.name} exam`).join(' · ')}</div> : null}
              <div className="wcol-progress">
                <span style={{ width: `${stats.pct}%` }} />
              </div>
              <div className="wcol-body">
                {dayTasks.length === 0 ? (
                  <div className="wcol-empty">—</div>
                ) : (
                  dayTasks.map((t) => <TaskChip key={t.id} task={t} clock={settings.clock} now={now} onToggle={onToggle} onOpen={onOpen} selected={selectedId === t.id} />)
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
