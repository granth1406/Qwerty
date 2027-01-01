import React, { useMemo } from 'react'
import { TaskChip } from './TaskItem.jsx'
import { sortTasks } from '../lib/model.mjs'
import { subjectColor } from '../lib/subjects.mjs'
import { examRangeOn } from '../lib/exams.mjs'
import { fromKey, pad, todayKey, weekDays, weekdayShort } from '../lib/dates.mjs'

function tint(hex, alpha) {
  const h = String(hex || '').replace('#', '')
  if (h.length !== 6) return `rgba(128, 128, 128, ${alpha})`
  const n = parseInt(h, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

function colorOf(task) {
  const name = task.subject || task.category || ''
  let hash = 0
  const palette = ['#7fb2f0', '#57c99a', '#9c8cf5', '#e8b45c', '#f27c7c', '#7fd6ce', '#a8a2b8', '#d79be8', '#8fbf6a', '#e0a06a']
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 9973
  return palette[hash % palette.length]
}

const minutesOf = (time) => {
  const m = String(time || '').match(/^(\d{2}):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

// The week as a timetable: hours down the side, one column per day, blocks
// placed at their real time and coloured by subject. Untimed work sits under
// the grid so it never hides.
export default function WeekView({ dateKey, tasks, subjects = [], settings, now, onOpen, onToggle, onAdd, selectedId, targetExam = null }) {
  const today = todayKey(now)
  const days = weekDays(dateKey, settings.weekStart)

  const timed = useMemo(() => tasks.filter((t) => t.time && days.includes(t.date)), [tasks, days])

  /* the visible window: 8am to 9pm unless something falls outside it */
  const [startHour, endHour] = useMemo(() => {
    const mins = timed.map((t) => minutesOf(t.time)).filter((n) => n !== null)
    if (!mins.length) return [8, 21]
    return [Math.max(0, Math.min(8, Math.floor(Math.min(...mins) / 60))), Math.min(24, Math.max(21, Math.ceil((Math.max(...mins) + 60) / 60)))]
  }, [timed])
  const span = Math.max(1, endHour - startHour)
  const hours = useMemo(() => Array.from({ length: span }, (_, i) => startHour + i), [startHour, span])

  const nowPct = ((now.getHours() * 60 + now.getMinutes() - startHour * 60) / (span * 60)) * 100

  return (
    <div className="view week-view">
      <div className="wtl">
        <div className="wtl-axis">
          {hours.map((h) => (
            <div className="wtl-hour" key={h}>
              {settings.clock === '24' ? `${pad(h)}:00` : `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`}
            </div>
          ))}
        </div>

        <div className="wtl-days">
          {days.map((d) => {
            const dayTasks = sortTasks(tasks.filter((t) => t.date === d))
            const withTime = dayTasks.filter((t) => t.time)
            const anytime = dayTasks.filter((t) => !t.time)
            const isToday = d === today
            /* exams dated on this day, from the subject list and from exam
               entries that are not already on the day as a task */
            const period = examRangeOn(targetExam, d)
            const dayExams = subjects.filter(
              (s) => s.exam === d && !dayTasks.some((t) => t.kind === 'exam' && String(t.subject || '').toLowerCase() === String(s.name || '').toLowerCase())
            )

            /* stack overlapping blocks side by side instead of on top */
            const placed = []
            for (const t of withTime) {
              const start = minutesOf(t.time) || startHour * 60
              const dur = Number(t.duration) > 0 ? Number(t.duration) : 30
              const end = start + Math.max(15, dur)
              const clash = placed.filter((p) => start < p.end && end > p.start)
              placed.push({ t, start, end, lane: clash.length })
            }

            return (
              <div className={'wtl-day' + (isToday ? ' is-today' : '')} key={d}>
                <div className="wtl-head">
                  <span className="dow">{weekdayShort(d)}</span>
                  <span className="num">{fromKey(d).getDate()}</span>
                  <span className="n">{dayTasks.length || ''}</span>
                </div>

                {dayExams.length || period ? (
                  <div className="wtl-exams">
                    {period ? (
                      <span className="wtl-exam is-period" title={`${period.name} · ${period.day} of ${period.total}`}>
                        <span className="wtl-exam-t">
                          {period.name} {period.total > 1 ? `${period.day}/${period.total}` : ''}
                        </span>
                      </span>
                    ) : null}
                    {dayExams.map((s) => (
                      <span className="wtl-exam" key={s.id} title={`${s.name} exam`}>
                        <i style={{ background: subjectColor(s) }} />
                        <span className="wtl-exam-t">{s.name} exam</span>
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="wtl-track" style={{ '--hr': `${100 / span}%` }}>
                  {placed.map(({ t, start, end, lane }) => {
                    const top = ((start - startHour * 60) / (span * 60)) * 100
                    const height = ((end - start) / (span * 60)) * 100
                    const c = colorOf(t)
                    return (
                      <button
                        className={'wtl-block' + (t.done ? ' is-done' : '') + (end - start <= 45 ? ' is-short' : '') + (selectedId === t.id ? ' is-selected' : '') + (t.kind === 'exam' ? ' is-exam' : '')}
                        key={t.id}
                        data-task-id={t.id}
                        onClick={() => onOpen(t)}
                        style={{
                          top: `${top}%`,
                          height: `calc(${height}% - 1px)`,
                          minHeight: 15,
                          left: `${1 + lane * 5}px`,
                          background: tint(c, 0.22),
                          borderLeftColor: c
                        }}
                        title={`${t.title} · ${t.time}${t.duration ? ` (${t.duration}m)` : ''}`}
                      >
                        <span className="bt">{t.time}</span>
                        <span className="btitle">{t.title}</span>
                      </button>
                    )
                  })}
                  {isToday && nowPct >= 0 && nowPct <= 100 ? <div className="wtl-now" style={{ top: `${nowPct}%` }} /> : null}
                </div>

                {anytime.length ? (
                  <div className="wtl-anytime">
                    <div className="wtl-anytime-head">{anytime.length} untimed</div>
                    <div className="wtl-anytime-list">
                      {anytime.map((t) => (
                        <TaskChip key={t.id} task={t} clock={settings.clock} now={now} onToggle={onToggle} onOpen={onOpen} selected={selectedId === t.id} />
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
