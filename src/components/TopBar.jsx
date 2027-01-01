import React from 'react'
import Icon from './Icon.jsx'
import QuickAdd from './QuickAdd.jsx'
import { win } from '../lib/api.mjs'

// The header is one line: where you are, the period, the controls, the command
// bar. No page titles below it, no eyebrow labels — the view name is small and
// lives here so the board underneath starts at the top of the window.
const TITLES = {
  overview: 'Overview',
  day: 'Day',
  week: 'Week',
  month: 'Month',
  study: 'Study',
  tasks: 'Tasks'
}

export default function TopBar({
  view,
  period,
  onPrev,
  onNext,
  onToday,
  onNew,
  onFocus,
  onSettings,
  onKeys,
  isMax,
  showWindowControls,
  onAdd,
  addRef,
  clock
}) {
  return (
    <header className="topbar">
      <div className="tb-row">
        <div className="tb-title">
          <span className="tb-view">{TITLES[view] || 'Qwerty'}</span>
          <span className="tb-div" />
          <button className="nav-key-btn" onClick={onPrev} aria-label="Previous" title="Previous (←)">
            <Icon name="left" size={11} />
          </button>
          <span className="period">{period}</span>
          <button className="nav-key-btn" onClick={onNext} aria-label="Next" title="Next (→)">
            <Icon name="right" size={11} />
          </button>
          <button className="tb-today" onClick={onToday} title="Today (T)">
            Today
          </button>
        </div>

        <div className="tb-cmd">
          <QuickAdd onAdd={onAdd} inputRef={addRef} clock={clock} />
        </div>

        <div className="tb-right">
          <button className="ghost-btn" onClick={onFocus} title="Focus timer (Ctrl+F)">
            <Icon name="clock" size={12} /> <span className="btn-word">Focus</span>
          </button>
          <button className="primary-btn" onClick={onNew} title="New task (N)">
            <Icon name="plus" size={12} /> <span className="btn-word">New task</span> <kbd>N</kbd>
          </button>

          {showWindowControls ? (
            <div className="wincontrols">
              <button className="win-btn" onClick={() => win.minimize()} aria-label="Minimise" title="Minimise">
                <Icon name="min" size={11} />
              </button>
              <button
                className="win-btn"
                onClick={() => win.toggleMax()}
                aria-label={isMax ? 'Restore' : 'Maximise'}
                title={isMax ? 'Restore' : 'Maximise'}
              >
                <Icon name={isMax ? 'restore' : 'max'} size={11} />
              </button>
              <button className="win-btn is-close" onClick={() => win.close()} aria-label="Close" title="Close">
                <Icon name="close" size={11} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
