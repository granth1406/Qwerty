import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Icon from './components/Icon.jsx'
import { applyTheme } from './lib/themes.mjs'
import { pad } from './lib/dates.mjs'
import './widget.css'

applyTheme()

/* The widget is a window of its own, so it gets its own root. In the shell it
   is fed by the main window; opened in a browser it shows a sample session so
   the page can be looked at without Electron. */
const DEMO = {
  active: true,
  running: true,
  minutes: 25,
  remainingMs: 12 * 60000 + 41000,
  asOf: Date.now(),
  startedAt: new Date().toISOString(),
  subject: 'Operating Systems',
  project: null
}

function bridge() {
  return (typeof window !== 'undefined' && window.qwerty && window.qwerty.widget) || null
}

function clock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

function Widget() {
  const api = bridge()
  const [state, setState] = useState(() => (api ? null : DEMO))
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!api || !api.onState) return
    return api.onState((next) => setState(next))
  }, [api])

  // The clock runs here, from the timestamps it was handed, so a stalled or
  // throttled main window cannot make it drift.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])

  const send = (action) => {
    if (api && api.action) api.action(action)
  }

  if (!state || !state.active) {
    return <div className="wf-idle" aria-hidden="true" />
  }

  const totalMs = Math.max(1, (Number(state.minutes) || 25) * 60000)
  const left = state.running
    ? Math.max(0, (Number(state.asOf) || now) + (Number(state.remainingMs) || 0) - now)
    : Math.max(0, Number(state.remainingMs) || 0)
  const pct = Math.min(100, Math.max(0, ((totalMs - left) / totalMs) * 100))
  const label = state.subject || state.project || 'Focus session'

  return (
    <div className="wf-card">
      <div className="wf-top">
        <span className={'wf-dot' + (state.running ? ' is-live' : '')} />
        <span className="wf-label" title={label}>
          {label}
        </span>
        <button className="wf-mini" onClick={() => send('open')} aria-label="Open Qwerty" title="Open Qwerty">
          <Icon name="outward" size={12} />
        </button>
      </div>

      <div className="wf-bottom">
        <span className={'wf-clock mono' + (state.running ? '' : ' is-paused')}>{clock(left)}</span>
        <span className="wf-note">{state.running ? 'studying' : 'paused'}</span>
        <div className="wf-actions">
          <button
            className="wf-btn"
            onClick={() => send('toggle')}
            aria-label={state.running ? 'Pause session' : 'Resume session'}
            title={state.running ? 'Pause' : 'Resume'}
          >
            <Icon name={state.running ? 'pause' : 'play'} size={13} stroke={1.8} />
          </button>
          <button className="wf-btn is-stop" onClick={() => send('stop')} aria-label="End session and log it" title="End and log">
            <Icon name="stop" size={12} stroke={1.6} />
          </button>
        </div>
      </div>

      <div className="wf-progress">
        <i style={{ width: pct + '%' }} />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Widget />)
