import React from 'react'
import Icon from './Icon.jsx'
import { dayStats } from '../lib/model.mjs'
import { todayKey } from '../lib/dates.mjs'
import checkMark from '../assets/check-mark.svg'

// The rail is one column of icons with a small label under each, the current
// view filled with the accent. The tooltip still carries the shortcut.
const NAV = [
  { id: 'overview', label: 'Overview', key: '0', icon: 'chart' },
  { id: 'day', label: 'Today', key: '1', icon: 'sun' },
  { id: 'week', label: 'Week', key: '2', icon: 'columns' },
  { id: 'month', label: 'Month', key: '3', icon: 'grid' },
  { id: 'study', label: 'Study', key: '4', icon: 'book' },
  { id: 'tasks', label: 'All tasks', key: '5', icon: 'list' }
]

export default function Sidebar({ view, onView, tasks, settings, onSettings, onKeys }) {
  const stats = dayStats(tasks, todayKey())

  return (
    <aside className="rail">
      <div className="brand">
        <img className="brand-mark" src={checkMark} alt="Qwerty" width="34" height="34" />
      </div>

      <nav className="nav" aria-label="Views">
        {NAV.map((n) => (
          <button
            key={n.id}
            className={'rail-btn' + (view === n.id ? ' is-active' : '')}
            onClick={() => onView(n.id)}
            aria-current={view === n.id ? 'page' : undefined}
            aria-label={`${n.label} (${n.key})`}
            data-tip={`${n.label} · ${n.key}`}
          >
            <Icon name={n.icon} size={16} />
            <span className="rail-lab">{n.label}</span>
            {n.id === 'day' && stats.open ? <span className="rail-badge">{stats.open}</span> : null}
          </button>
        ))}
      </nav>

      <div className="rail-foot">
        <button className="rail-btn" onClick={onKeys} aria-label="Keyboard shortcuts" data-tip="Shortcuts · ?">
          <span className="qmark">?</span>
          <span className="rail-lab">Keys</span>
        </button>
        <button className="rail-btn" onClick={onSettings} aria-label="Settings" data-tip="Settings">
          <Icon name="settings" size={16} />
          <span className="rail-lab">Settings</span>
        </button>
      </div>
    </aside>
  )
}
