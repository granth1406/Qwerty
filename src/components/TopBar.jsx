import React from 'react'
import Icon from './Icon.jsx'
import QuickAdd from './QuickAdd.jsx'
import { win } from '../lib/api.mjs'

export default function TopBar({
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
      <div className="tb-left">
        <div className="tb-period">
          <button className="nav-key-btn" onClick={onPrev} aria-label="Previous" title="Previous (←)">
            <Icon name="left" size={13} />
          </button>
          <span className="period">{period}</span>
          <button className="nav-key-btn" onClick={onNext} aria-label="Next" title="Next (→)">
            <Icon name="right" size={13} />
          </button>
        </div>
        <button className="ghost-btn sm" onClick={onToday} title="Today (T)">
          Today <kbd>T</kbd>
        </button>
      </div>

      <div className="tb-right">
        <button className="ghost-btn" onClick={onFocus} title="Focus timer (Ctrl+F)">
          <Icon name="clock" size={13} /> <span className="btn-word">Focus</span>
        </button>
        <button className="primary-btn" onClick={onNew} title="New task (N)">
          <Icon name="plus" size={13} /> <span className="btn-word">New task</span> <kbd>N</kbd>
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

      {/* The command bar is the centre of the app, not a search field. */}
      <div className="tb-cmd">
        <QuickAdd onAdd={onAdd} inputRef={addRef} clock={clock} />
      </div>
    </header>
  )
}
