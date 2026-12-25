import React from 'react'
import Icon from './Icon.jsx'
import { fromKey, monthMatrix, monthName, todayKey, WEEKDAY_SHORT } from '../lib/dates.mjs'
import { categoryColor } from '../lib/model.mjs'

export default function MonthView({ dateKey, tasks, subjects = [], settings, now, onOpen, onDay, onAdd, selectedId }) {
  const today = todayKey(now)
  const cells = monthMatrix(dateKey, settings.weekStart)
  const d = fromKey(dateKey)
  const headerOrder = settings.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6]

  return (
    <div className="view month-view">
      <header className="page-head">
        <div>
          <div className="eyebrow">Month</div>
          <h1 className="page-title">
            {monthName(dateKey)} {d.getFullYear()}
          </h1>
          <p className="lede">{tasks.filter((t) => t.date.slice(0, 7) === dateKey.slice(0, 7)).length} tasks this month</p>
        </div>
      </header>

      <div className="month">
        <div className="month-head">
          {headerOrder.map((i) => (
            <div key={i} className="month-dow">
              {WEEKDAY_SHORT[i]}
            </div>
          ))}
        </div>
        <div className="month-grid">
          {cells.map((cell) => {
            const dayTasks = tasks.filter((t) => t.date === cell.key)
            const open = dayTasks.filter((t) => !t.done)
            const isToday = cell.key === today
            const exams = subjects.filter((s) => s.exam === cell.key)
            return (
              <div key={cell.key} className={'mcell' + (cell.inMonth ? '' : ' is-out') + (isToday ? ' is-today' : '')} onClick={() => onDay(cell.key)}>
                <div className="mcell-head">
                  <span className="mcell-day mono">{cell.day}</span>
                  <button
                    className="icon-btn xs mcell-add"
                    onClick={(e) => {
                      e.stopPropagation()
                      onAdd(cell.key)
                    }}
                    aria-label="Add task"
                  >
                    <Icon name="plus" size={10} />
                  </button>
                </div>
                <div className="mcell-body">
                  {exams.length ? <div className="mexam">{exams.map((e) => `${e.name} exam`).join(' · ')}</div> : null}
                  {dayTasks.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      className={'mpill' + (t.done ? ' is-done' : '') + (selectedId === t.id ? ' is-selected' : '')}
                      data-task-id={t.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpen(t)
                      }}
                    >
                      <i style={{ background: categoryColor(t.category) }} />
                      <span>{t.title}</span>
                    </div>
                  ))}
                  {dayTasks.length > 3 ? <div className="mcell-more">+{dayTasks.length - 3} more</div> : null}
                </div>
                {dayTasks.length && open.length === 0 ? <span className="mcell-done" /> : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
