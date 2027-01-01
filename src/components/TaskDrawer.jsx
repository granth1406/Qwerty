import React, { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import { CATEGORIES, makeTask } from '../lib/model.mjs'

const KINDS = [
  { id: 'task', label: 'Task' },
  { id: 'study', label: 'Study' },
  { id: 'assignment', label: 'Deadline' },
  { id: 'class', label: 'Class' },
  { id: 'exam', label: 'Exam' }
]
const REMIND_OPTIONS = [
  { v: '', label: 'Default' },
  { v: '0', label: 'Off' },
  { v: '5', label: '5 min before' },
  { v: '10', label: '10 min before' },
  { v: '15', label: '15 min before' },
  { v: '30', label: '30 min before' },
  { v: '60', label: '1 hour before' }
]

export default function TaskDrawer({ initial, subjects, projects, settings, onSave, onDelete, onToggle, onClose }) {
  const isNew = !initial || !initial.id
  const base = isNew ? makeTask({ date: initial && initial.date, time: initial && initial.time }) : initial
  const [draft, setDraft] = useState({
    title: isNew ? '' : base.title,
    notes: base.notes || '',
    date: base.date,
    time: base.time || '',
    duration: base.duration ? String(base.duration) : '',
    priority: base.priority || 'medium',
    category: base.category || 'Personal',
    subject: base.subject || '',
    project: base.project || '',
    kind: base.kind || 'task',
    repeat: base.recurrence ? base.recurrence.freq : 'none',
    remind: base.remind === null || base.remind === undefined ? '' : String(base.remind)
  })

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))

  const submit = (e) => {
    e.preventDefault()
    const payload = {
      title: draft.title.trim() || 'Untitled',
      notes: draft.notes,
      date: draft.date,
      time: draft.time || null,
      duration: draft.duration ? Number(draft.duration) : null,
      priority: draft.priority,
      category: draft.category,
      subject: draft.subject || null,
      project: draft.project || null,
      kind: draft.kind,
      remind: draft.remind === '' ? null : Number(draft.remind),
      recurrence:
        draft.repeat === 'none'
          ? null
          : {
              freq: draft.repeat,
              interval: 1,
              weekday: draft.repeat === 'weekly' ? new Date(draft.date + 'T00:00:00').getDay() : null
            }
    }
    onSave(payload, isNew ? null : initial.id)
  }

  return (
    <div className="drawer-wrap">
      <div className="drawer-scrim" onClick={onClose} />
      <form className="drawer" onSubmit={submit}>
        <div className="drawer-head">
          <div className="eyebrow">{isNew ? 'New task' : 'Edit task'}</div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={14} />
          </button>
        </div>

        <input
          className="drawer-title"
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="What needs doing?"
          autoFocus
          aria-label="Task title"
        />

        <textarea
          className="drawer-notes"
          value={draft.notes}
          onChange={(e) => set({ notes: e.target.value })}
          placeholder="Notes, links, what done looks like…"
          rows={3}
          aria-label="Notes"
        />

        <div className="field-row">
          <label className="field">
            <span>Date</span>
            <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="field">
            <span>Time</span>
            <input type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} />
          </label>
          <label className="field">
            <span>Minutes</span>
            <input type="number" min="5" step="5" value={draft.duration} onChange={(e) => set({ duration: e.target.value })} placeholder="—" />
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Type</span>
            <select value={draft.kind} onChange={(e) => set({ kind: e.target.value })}>
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Repeat</span>
            <select value={draft.repeat} onChange={(e) => set({ repeat: e.target.value })}>
              <option value="none">Never</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <label className="field">
            <span>Reminder</span>
            <select value={draft.remind} onChange={(e) => set({ remind: e.target.value })}>
              {REMIND_OPTIONS.map((r) => (
                <option key={r.v} value={r.v}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Subject</span>
            <select value={draft.subject} onChange={(e) => set({ subject: e.target.value })}>
              <option value="">None</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Project</span>
            <select value={draft.project} onChange={(e) => set({ project: e.target.value })}>
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field">
          <span>Category</span>
          <div className="chip-row">
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c.name}
                className={'pick' + (draft.category === c.name ? ' is-active' : '')}
                onClick={() => set({ category: c.name })}
              >
                <i style={{ background: c.color }} />
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Priority</span>
          <div className="chip-row">
            {['high', 'medium', 'low'].map((p) => (
              <button type="button" key={p} className={'pick' + (draft.priority === p ? ' is-active' : '')} onClick={() => set({ priority: p })}>
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="drawer-foot">
          {!isNew ? (
            <>
              <button type="button" className="ghost-btn sm" onClick={() => onToggle(initial.id)}>
                <Icon name="check" size={12} /> {initial.done ? 'Reopen' : 'Mark done'}
              </button>
              <button
                type="button"
                className="ghost-btn sm is-danger"
                onClick={() => {
                  onDelete(initial.id)
                  onClose()
                }}
              >
                <Icon name="trash" size={12} /> Delete
              </button>
            </>
          ) : (
            <span className="drawer-hint">Reminders fire while the app is open.</span>
          )}
          <div className="drawer-foot-right">
            <button type="button" className="ghost-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              {isNew ? 'Add task' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
