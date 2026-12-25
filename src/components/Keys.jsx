import React from 'react'
import Icon from './Icon.jsx'

const ROWS = [
  ['Ctrl + K', 'Quick add - type it, press Enter'],
  ['N', 'New task, full form'],
  ['F', 'Start the focus timer'],
  ['/', 'Search every task'],
  ['0', 'Overview - the dashboard'],
  ['1 - 5', 'Today, Week, Month, Study, All tasks'],
  ['T', 'Jump to today'],
  ['Shift + T', 'Next theme, applied instantly'],
  ['Shift + G', 'Theme gallery - eleven themes, live previews'],
  ['left / right', 'Back or forward a day, week or month'],
  ['J / K', 'Move down or up the list'],
  ['Space', 'Tick the selected task off'],
  ['Enter', 'Open the selected task'],
  ['Del', 'Delete the selected task'],
  ['?', 'This legend'],
  ['Esc', 'Close any panel']
]

// A stylised board: the keys that actually do something, lit.
const BOARD = [
  [
    { cap: '?', sub: 'keys' },
    { cap: '0', sub: 'overview', v: 'overview' },
    { cap: '1', sub: 'today', v: 'day' },
    { cap: '2', sub: 'week', v: 'week' },
    { cap: '3', sub: 'month', v: 'month' },
    { cap: '4', sub: 'study', v: 'study' },
    { cap: '5', sub: 'all', v: 'tasks' },
    { cap: 'T', sub: 'jump' },
    { cap: '⇧T', sub: 'theme' },
    { cap: 'N', sub: 'new' },
    { cap: 'F', sub: 'focus' },
    { cap: '/', sub: 'find' }
  ],
  [
    { cap: '←', sub: 'prev' },
    { cap: '→', sub: 'next' },
    { cap: 'J', sub: 'down' },
    { cap: 'K', sub: 'up' },
    { cap: 'SPACE', sub: 'done', w: 'w2' },
    { cap: '⏎', sub: 'open', w: 'w2' },
    { cap: 'DEL', sub: 'delete', w: 'w2' }
  ]
]

export default function Keys({ onClose, view }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="keys-modal" onClick={(e) => e.stopPropagation()}>
        <div className="focus-head">
          <div>
            <div className="eyebrow">Shortcuts</div>
            <div className="focus-title">Qwerty runs without a mouse</div>
            <p className="keys-lede">
              The lit key is the view you are in. Every key below works without a mouse. Press ? any time to bring this back,
              Esc to close it. The command bar also takes <b>theme paper</b> - type a theme name and press Enter.
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={14} />
          </button>
        </div>

        <div className="keys-board">
          {BOARD.map((row, i) => (
            <div key={i} className="keys-row-board">
              {row.map((k) => (
                <div key={k.cap} className={'cap' + (k.v && k.v === view ? ' is-live' : '') + ' ' + (k.w || '')}>
                  {k.cap}
                  <span>{k.sub}</span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="keys-list">
          {ROWS.map(([k, v]) => (
            <div key={k} className="keys-row">
              <kbd>{k}</kbd>
              <span>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
