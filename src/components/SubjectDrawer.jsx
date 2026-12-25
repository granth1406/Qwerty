import React, { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

const STATUS = [
  { id: 'scheduled', label: 'Exam scheduled' },
  { id: 'done', label: 'Exam done' },
  { id: 'graded', label: 'Graded' },
  { id: 'optional', label: 'Optional' },
  { id: 'unknown', label: 'Not set' }
]

export default function SubjectDrawer({ initial, semester, onSave, onDelete, onClose }) {
  const isNew = !initial || !initial.id
  const [d, setD] = useState({
    name: initial ? initial.name : '',
    full: initial ? initial.full || '' : '',
    code: initial ? initial.code || '' : '',
    credits: initial ? String(initial.credits ?? 3) : '3',
    exam: initial && initial.exam ? initial.exam : '',
    examTime: initial && initial.examTime ? initial.examTime : '',
    status: initial ? initial.status || 'scheduled' : 'scheduled',
    grade: initial && initial.grade ? initial.grade : ''
  })
  const set = (patch) => setD((x) => ({ ...x, ...patch }))

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = (e) => {
    e.preventDefault()
    if (!d.name.trim()) return
    onSave(
      {
        name: d.name.trim(),
        full: d.full.trim() || d.name.trim(),
        code: d.code.trim() || null,
        credits: Number(d.credits) || 0,
        exam: d.exam || null,
        examTime: d.examTime || null,
        status: d.exam ? d.status : d.status === 'scheduled' ? 'unknown' : d.status,
        grade: d.grade.trim() || null
      },
      isNew ? null : initial.id
    )
  }

  return (
    <div className="drawer-wrap">
      <div className="drawer-scrim" onClick={onClose} />
      <form className="drawer" onSubmit={submit}>
        <div className="drawer-head">
          <div className="eyebrow">{isNew ? `New subject · semester ${semester}` : 'Edit subject'}</div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={13} />
          </button>
        </div>

        <label className="field">
          <span>Name</span>
          <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="System Design" autoFocus />
        </label>

        <label className="field">
          <span>Full name (optional)</span>
          <input value={d.full} onChange={(e) => set({ full: e.target.value })} placeholder="Full subject name" />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Code (optional)</span>
            <input value={d.code} onChange={(e) => set({ code: e.target.value })} placeholder="Course code" />
          </label>
          <label className="field">
            <span>Credits</span>
            <input value={d.credits} onChange={(e) => set({ credits: e.target.value })} inputMode="numeric" />
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Exam date</span>
            <input type="date" value={d.exam} onChange={(e) => set({ exam: e.target.value })} />
          </label>
          <label className="field">
            <span>Exam time (optional)</span>
            <input type="time" value={d.examTime} onChange={(e) => set({ examTime: e.target.value })} />
          </label>
        </div>

        <label className="field">
          <span>Status</span>
          <select value={d.status} onChange={(e) => set({ status: e.target.value })}>
            {STATUS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>

        {d.status === 'graded' ? (
          <label className="field">
            <span>Grade</span>
            <input value={d.grade} onChange={(e) => set({ grade: e.target.value })} placeholder="O" maxLength={3} />
          </label>
        ) : null}

        <div className="drawer-foot">
          {!isNew ? (
            <button type="button" className="ghost-btn sm is-danger" onClick={() => onDelete(initial.id)}>
              <Icon name="trash" size={12} /> Delete
            </button>
          ) : null}
          <span className="drawer-hint">Saved to the same JSON file</span>
          <div className="drawer-foot-right">
            <button type="button" className="ghost-btn sm" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-btn sm" disabled={!d.name.trim()}>
              {isNew ? 'Add subject' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
