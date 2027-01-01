import React from 'react'
import Icon from './Icon.jsx'
import { fromKey, monthMatrix, monthName, todayKey, WEEKDAY_SHORT } from '../lib/dates.mjs'
import { categoryColor } from '../lib/model.mjs'
import { examRangeOn } from '../lib/exams.mjs'

export default function MonthView({ dateKey, tasks, subjects = [], settings, now, onOpen, onDay, onAdd, selectedId, targetExam = null }) {
  const today = todayKey(now)
  const cells = monthMatrix(dateKey, settings.weekStart)
  const d = fromKey(dateKey)
  const headerOrder = settings.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6]

  return (
    <div className="view month-view">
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
            const period = examRangeOn(targetExam, cell.key)
            const examTasks = dayTasks.filter((t) => t.kind === 'exam')
            const exams = subjects.filter(
              (s) => s.exam === cell.key && !examTasks.some((t) => String(t.subject || '').toLowerCase() === String(s.name || '').toLowerCase())
            )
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
                  {exams.length || period ? (
                    <div className="mexam">{[...(period ? [period.name] : []), ...exams.map((e) => `${e.name} exam`)].join(' · ')}</div>
                  ) : null}
                  {dayTasks.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      className={'mpill' + (t.done ? ' is-done' : '') + (selectedId === t.id ? ' is-selected' : '') + (t.kind === 'exam' ? ' is-exam' : '')}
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
                </div>
                {dayTasks.length > 3 ? <div className="mcell-more">+{dayTasks.length - 3} more</div> : null}
                {dayTasks.length && open.length === 0 ? <span className="mcell-done" /> : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
