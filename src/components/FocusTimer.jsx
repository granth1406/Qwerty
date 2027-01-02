import React, { useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { fmtDuration, pad } from '../lib/dates.mjs'

const PRESETS = [15, 25, 50, 90]
// Any length the person types, inside what the model will keep.
const MIN_LEN = 5
const MAX_LEN = 600
// A session shorter than this is not worth a row in the log.
const MIN_LOG_MS = 30 * 1000
const clampLen = (n) => Math.max(MIN_LEN, Math.min(MAX_LEN, Math.round(Number(n) || MIN_LEN)))
const nowMs = () => Date.now()

export default function FocusTimer({ subjects, projects, settings, preset, onComplete, onSetLength, onClose }) {
  const startSubject = preset && !preset.project ? preset.name || '' : ''
  const startProject = preset && preset.project ? preset.name || '' : ''
  const startLen = clampLen(settings.focusMinutes || 25)
  const [minutes, setMinutes] = useState(startLen)
  const [draft, setDraft] = useState(String(startLen))
  const [running, setRunning] = useState(false)
  // Milliseconds already banked from finished stretches of this session. The
  // live stretch is measured against the wall clock, so a throttled or
  // minimised window cannot make the session run slow.
  const [spentMs, setSpentMs] = useState(0)
  const [startedAt, setStartedAt] = useState(null)
  const [tick, setTick] = useState(0)
  const [subject, setSubject] = useState(startSubject)
  const [project, setProject] = useState(startProject)
  const [done, setDone] = useState(false)
  const runFromRef = useRef(0)
  const loggedRef = useRef(false)
  const inputRef = useRef(null)

  const totalMs = minutes * 60 * 1000
  const liveMs = running ? spentMs + Math.max(0, nowMs() - runFromRef.current) : spentMs
  const remaining = Math.max(0, Math.ceil((totalMs - liveMs) / 1000))

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setTick((t) => t + 1), 250)
    return () => clearInterval(id)
  }, [running])

  /* One place that writes a session. The minutes are what was actually
     studied, and the start time is the real one, so the day it lands on and
     the totals in every view are right. */
  const logSession = (elapsedMs, endMs) => {
    const startIso = startedAt || new Date(endMs - elapsedMs).toISOString()
    const mins = Math.max(1, Math.min(MAX_LEN, Math.round(elapsedMs / 60000)))
    onComplete({
      minutes: mins,
      subject: subject || null,
      project: project || null,
      startedAt: startIso,
      endedAt: new Date(endMs).toISOString(),
      partial: elapsedMs < totalMs - 500
    })
  }

  // The countdown reached zero on its own.
  useEffect(() => {
    if (!running || loggedRef.current) return
    if (spentMs + Math.max(0, nowMs() - runFromRef.current) < totalMs) return
    loggedRef.current = true
    const end = nowMs()
    setSpentMs(totalMs)
    setRunning(false)
    setDone(true)
    logSession(totalMs, end)
  }, [tick, running, spentMs, totalMs])

  /* Closing the session logs the time actually studied, whether the countdown
     finished, was stopped, or the window was simply closed on it. */
  const finish = () => {
    if (!loggedRef.current) {
      const elapsed = running ? spentMs + Math.max(0, nowMs() - runFromRef.current) : spentMs
      if (elapsed >= MIN_LOG_MS) {
        loggedRef.current = true
        logSession(elapsed, nowMs())
      }
    }
    onClose()
  }

  const start = () => {
    if (!startedAt) setStartedAt(new Date().toISOString())
    runFromRef.current = nowMs()
    setRunning(true)
  }
  const pause = () => {
    setSpentMs(spentMs + Math.max(0, nowMs() - runFromRef.current))
    setRunning(false)
  }
  const toggle = () => (running ? pause() : start())
  const reset = () => {
    setSpentMs(0)
    setStartedAt(null)
    setRunning(false)
    setDone(false)
    loggedRef.current = false
    setTick((t) => t + 1)
  }

  /* The floating widget reads the same session. Push it the timestamps rather
     than a countdown, so it keeps its own clock. */
  const pushRef = useRef(0)
  useEffect(() => {
    const api = typeof window !== 'undefined' && window.qwerty && window.qwerty.widget
    if (!api || !api.push) return
    const stamp = nowMs()
    if (running && stamp - pushRef.current < 900) return
    pushRef.current = stamp
    api.push({
      active: true,
      running,
      minutes,
      remainingMs: Math.max(0, totalMs - liveMs),
      asOf: stamp,
      startedAt,
      subject: subject || null,
      project: project || null
    })
  }, [running, minutes, subject, project, startedAt, tick, done])

  // Leaving the session closes the widget, whichever way it was left.
  useEffect(() => {
    const api = typeof window !== 'undefined' && window.qwerty && window.qwerty.widget
    return () => {
      if (api && api.push) api.push({ active: false })
    }
  }, [])

  // The widget's two buttons arrive here, through the main process.
  const actionsRef = useRef({ toggle, finish })
  actionsRef.current = { toggle, finish }
  useEffect(() => {
    const api = typeof window !== 'undefined' && window.qwerty && window.qwerty.widget
    if (!api || !api.onAction) return
    return api.onAction((action) => {
      if (action === 'toggle') actionsRef.current.toggle()
      else if (action === 'stop') actionsRef.current.finish()
    })
  }, [])

  // A length is chosen before the session starts; changing it starts over.
  useEffect(() => {
    setSpentMs(0)
    setStartedAt(null)
    setRunning(false)
    setDone(false)
    loggedRef.current = false
    setTick((t) => t + 1)
  }, [minutes])

  // The one place a length is chosen. Presets are a shortcut for a single
  // session; a typed length is also remembered as the default for next time.
  const setLength = (n, remember) => {
    const v = clampLen(n)
    setMinutes(v)
    setDraft(String(v))
    if (remember && onSetLength) onSetLength(v)
  }
  // Read the field itself rather than the last render's state: a commit that
  // lands in the same tick as the keystroke still sees what was typed.
  const liveDraft = (el) => {
    const raw = el && 'value' in el ? String(el.value) : String(draft)
    return raw
  }
  const commitDraft = (e) => {
    const raw = liveDraft(e && e.currentTarget).trim()
    if (raw === '' || !Number.isFinite(Number(raw))) {
      setDraft(String(minutes))
      return
    }
    setLength(Number(raw), true)
  }
  const nudge = (delta) => {
    const raw = liveDraft(inputRef.current).trim()
    const base = raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : minutes
    setLength(base + delta, true)
  }

  const pct = useMemo(() => {
    const total = minutes * 60
    return total ? Math.min(100, ((total - remaining) / total) * 100) : 0
  }, [remaining, minutes])

  const mm = Math.floor(remaining / 60)
  const ss = remaining % 60
  const r = 84
  const c = 2 * Math.PI * r
  const ticks = Array.from({ length: 60 }, (_, i) => i)
  const isCustom = !PRESETS.includes(minutes)
  const studied = Math.floor(liveMs / 60000)

  return (
    <div className="overlay" onClick={finish}>
      <div className="focus-modal" onClick={(e) => e.stopPropagation()}>
        <div className="focus-head">
          <div>
            <div className="eyebrow">Focus session</div>
            <div className="focus-title">{done ? 'Session logged' : running ? 'In progress' : 'Ready when you are'}</div>
          </div>
          <button className="icon-btn" onClick={finish} aria-label={done ? 'Close' : 'Close and log the time studied'}>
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
            <button key={p} className={'preset' + (minutes === p ? ' is-active' : '')} onClick={() => setLength(p, false)}>
              {fmtDuration(p)}
            </button>
          ))}
          <div className={'preset-custom' + (isCustom ? ' is-active' : '')}>
            <button className="step-btn" onClick={() => nudge(-5)} aria-label="Five minutes less" title="-5 min">
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={MIN_LEN}
              max={MAX_LEN}
              step="1"
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitDraft(e)
                  e.currentTarget.blur()
                }
              }}
              aria-label="Session length in minutes"
              title={`Any length from ${MIN_LEN} to ${MAX_LEN} minutes`}
            />
            <span className="preset-custom-unit">min</span>
            <button className="step-btn" onClick={() => nudge(5)} aria-label="Five minutes more" title="+5 min">
              +
            </button>
          </div>
        </div>

        <div className="focus-actions">
          <button className="primary-btn wide" onClick={toggle} disabled={done}>
            {running ? 'Pause' : remaining === minutes * 60 ? 'Start' : 'Resume'}
          </button>
          <button className="ghost-btn" onClick={reset}>
            Reset
          </button>
        </div>
        <p className="focus-note">
          {running
            ? `Closing logs the ${studied >= 1 ? studied + ' min' : 'time'} you have actually studied, not the length you picked. Leave the window and the timer follows you, top right, draggable.`
            : 'Presets are a shortcut. Type any length and press Enter: it becomes your default, and Settings keeps it. Closing logs the time actually studied.'}
        </p>
      </div>
    </div>
  )
}
