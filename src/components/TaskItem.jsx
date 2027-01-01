import React from 'react'
import Icon from './Icon.jsx'
import { categoryColor, isOverdue, priorityMeta } from '../lib/model.mjs'
import { fmtDuration, fmtTime } from '../lib/dates.mjs'

export function Check({ done, onToggle, label = 'Mark done' }) {
  return (
    <button
      type="button"
      className={'check' + (done ? ' is-done' : '')}
      aria-label={label}
      aria-pressed={done}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <Icon name="check" size={11} stroke={2.2} />
    </button>
  )
}

const KIND_ICON = { class: 'calendar', assignment: 'flag', study: 'clock', exam: 'book', task: null }

export function TaskRow({ task, clock = '12', now, onToggle, onOpen, dense = false, selected = false }) {
  const overdue = isOverdue(task, now)
  const prio = priorityMeta(task.priority)
  return (
    <div
      className={'task' + (task.done ? ' is-done' : '') + (overdue ? ' is-overdue' : '') + (dense ? ' is-dense' : '') + (selected ? ' is-selected' : '') + (task.kind === 'exam' ? ' is-exam' : '')}
      data-task-id={task.id}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen(task)
        }
      }}
    >
      <Check done={task.done} onToggle={() => onToggle(task.id)} />
      <div className="task-main">
        <div className="task-title">
          {task.title}
          {task.priority === 'high' && !task.done ? <span className="prio-dot" style={{ background: prio.color }} title="High priority" /> : null}
        </div>
        <div className="task-meta">
          {task.time ? <span className="mono time">{fmtTime(task.time, clock)}</span> : <span className="dim">Anytime</span>}
          {task.duration ? <span className="dim">{fmtDuration(task.duration)}</span> : null}
          <span className="cat">
            <i style={{ background: categoryColor(task.category) }} />
            {task.subject || task.category}
          </span>
          {task.recurrence ? (
            <span className="meta-ico" title="Repeats">
              <Icon name="repeat" size={11} />
            </span>
          ) : null}
          {task.remind ? (
            <span className="meta-ico" title={`Reminder ${task.remind}m before`}>
              <Icon name="bell" size={11} />
            </span>
          ) : null}
          {task.kind && task.kind !== 'task' ? (
            <span className="meta-ico" title={task.kind}>
              <Icon name={KIND_ICON[task.kind] || 'list'} size={11} />
            </span>
          ) : null}
          {overdue ? <span className="tag-overdue">overdue</span> : null}
        </div>
      </div>
    </div>
  )
}

export function TaskChip({ task, clock = '12', onToggle, onOpen, now, selected = false }) {
  const overdue = isOverdue(task, now)
  return (
    <div
      className={'chip' + (task.done ? ' is-done' : '') + (overdue ? ' is-overdue' : '') + (selected ? ' is-selected' : '') + (task.kind === 'exam' ? ' is-exam' : '')}
      data-task-id={task.id}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(task)
      }}
      style={{ borderLeftColor: categoryColor(task.category) }}
    >
      <button
        type="button"
        className={'chip-dot' + (task.done ? ' is-done' : '')}
        aria-label="Toggle done"
        onClick={(e) => {
          e.stopPropagation()
          onToggle(task.id)
        }}
      />
      <span className="chip-text">
        {task.time ? <span className="chip-time mono">{fmtTime(task.time, clock)}</span> : null}
        <span className="chip-title">{task.title}</span>
        <span className="chip-meta">
          {task.subject || task.category}
          {task.duration ? ` · ${fmtDuration(task.duration)}` : ''}
        </span>
      </span>
    </div>
  )
}

export function EmptyState({ icon = 'spark', title, body, action }) {
  return (
    <div className="empty">
      <div className="empty-ico">
        <Icon name={icon} size={18} />
      </div>
      <div>
        <div className="empty-title">{title}</div>
        {body ? <div className="empty-body">{body}</div> : null}
        {action ? <div className="empty-action">{action}</div> : null}
      </div>
    </div>
  )
}
