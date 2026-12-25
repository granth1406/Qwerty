import React, { useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { fmtDuration, pad } from '../lib/dates.mjs'

const PRESETS = [15, 25, 50, 90]

export default function FocusTimer({ subjects, projects, settings, preset, onComplete, onClose }) {
  const startSubject = preset && !preset.project ? preset.name || '' : ''
  const startProject = preset && preset.project ? preset.name || '' : ''
  const [minutes, setMinutes] = useState(settings.focusMinutes || 25)
  const [remaining, setRemaining] = useState((settings.focusMinutes || 25) * 60)
  const [running, setRunning] = useState(false)
  const [subject, setSubject] = useState(startSubject)
  const [project, setProject] = useState(startProject)
  const [done, setDone] = useState(false)
  const firedRef = useRef(false)

  useEffect(() => {
    setRemaining(minutes * 60)
    setRunning(false)
    setDone(false)
    firedRef.current = false
  }, [minutes])

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setRemaining((r) => (r <= 1 ? 0 : r - 1)), 1000)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (remaining !== 0 || firedRef.current) return
    firedRef.current = true
    setRunning(false)
    setDone(true)
    onComplete({ minutes, subject: subject || null, project: project || null })
  }, [remaining])

  const pct = useMemo(() => {
    const total = minutes * 60
    return total ? Math.min(100, ((total - remaining) / total) * 100) : 0
  }, [remaining, minutes])

  const mm = Math.floor(remaining / 60)
  const ss = remaining % 60
  const r = 84
  const c = 2 * Math.PI * r
  const ticks = Array.from({ length: 60 }, (_, i) => i)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="focus-modal" onClick={(e) => e.stopPropagation()}>
        <div className="focus-head">
          <div>
            <div className="eyebrow">Focus session</div>
            <div className="focus-title">{done ? 'Session logged' : running ? 'In progress' : 'Ready when you are'}</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={14} />
          </button>
        </div>

        <div className="focus-ring">
          <svg width="240" height="240" viewBox="0 0 240 240">
            {ticks.map((i) => {
              const a = (i / 60) * Math.PI * 2 - Math.PI / 2
              const major = i % 5 === 0
              const rIn = major ? 103 : 108
              const rOut = 116
              const lit = pct > 0 && (i / 60) * 100 <= pct
              return (
                <line
                  key={i}
                  x1={120 + Math.cos(a) * rIn}
                  y1={120 + Math.sin(a) * rIn}
                  x2={120 + Math.cos(a) * rOut}
                  y2={120 + Math.sin(a) * rOut}
                  stroke={lit ? 'var(--lime)' : major ? '#40506F' : '#26314A'}
                  strokeWidth={major ? 1.8 : 1}
                  strokeLinecap="round"
                  opacity={lit ? 0.95 : 1}
                />
              )
            })}
            <circle cx="120" cy="120" r={r} className="ring-track" strokeWidth="6" fill="none" />
            <circle
              cx="120"
              cy="120"
              r={r}
              className="ring-fill"
              strokeWidth="6"
              fill="none"
              strokeDasharray={c}
              strokeDashoffset={c - (pct / 100) * c}
              strokeLinecap="round"
              transform="rotate(-90 120 120)"
            />
          </svg>
          <div className="focus-clock mono">
            <strong>
              {pad(mm)}:{pad(ss)}
            </strong>
            <span>{subject || project || 'No subject'}</span>
          </div>
        </div>

        <div className="focus-fields">
          <label className="field">
            <span>Subject</span>
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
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
            <select value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="preset-row">
          {PRESETS.map((p) => (
            <button key={p} className={'preset' + (minutes === p ? ' is-active' : '')} onClick={() => setMinutes(p)}>
              {fmtDuration(p)}
            </button>
          ))}
        </div>

        <div className="focus-actions">
          <button className="primary-btn wide" onClick={() => setRunning((v) => !v)} disabled={done}>
            {running ? 'Pause' : remaining === minutes * 60 ? 'Start' : 'Resume'}
          </button>
          <button
            className="ghost-btn"
            onClick={() => {
              setRemaining(minutes * 60)
              setRunning(false)
              setDone(false)
              firedRef.current = false
            }}
          >
            Reset
          </button>
        </div>
        <p className="focus-note">Sessions count toward your streak and the time per subject. A desktop notification fires when it ends.</p>
      </div>
    </div>
  )
}
