import React, { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { THEMES, themeVars } from '../lib/themes.mjs'

// The gallery: every theme is rendered with its own tokens, so what you see in
// a card is the real thing, not a swatch. Click one and the whole app changes.
function Preview({ theme }) {
  return (
    <div className="tprev" style={themeVars(theme)} data-theme={theme.id} aria-hidden="true">
      <div className="tprev-head">
        <span className="tprev-day">20</span>
        <span className="tprev-mon">December</span>
        <span className="tprev-label">Today</span>
      </div>
      <div className="tprev-tiles">
        <div className="tprev-tile">
          <span className="tprev-tile-k">CGPA</span>
          <span className="tprev-tile-v">8.89</span>
        </div>
        <div className="tprev-tile is-key">
          <span className="tprev-tile-k">SGPA</span>
          <span className="tprev-tile-v">9.60</span>
        </div>
      </div>
      <div className="tprev-row is-key">
        <span className="tprev-box is-done" />
        <span className="tprev-text">System Design revision</span>
        <span className="tprev-time">18:00</span>
      </div>
      <div className="tprev-foot">
        <span className="tprev-chip">9 days</span>
        <span className="tprev-btn">Add subject</span>
      </div>
    </div>
  )
}

export default function ThemeGallery({ current, onPick, onClose }) {
  const start = Math.max(0, THEMES.findIndex((t) => t.id === current))
  const [focus, setFocus] = useState(start)
  const gridRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      const cols = 3
      if (e.key === 'ArrowRight') { e.preventDefault(); setFocus((i) => Math.min(THEMES.length - 1, i + 1)) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setFocus((i) => Math.max(0, i - 1)) }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setFocus((i) => Math.min(THEMES.length - 1, i + cols)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setFocus((i) => Math.max(0, i - cols)) }
      else if (e.key === 'Enter') { e.preventDefault(); onPick(THEMES[focus].id) }
      else if (e.key === 'Escape') { e.preventDefault(); onClose() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus, onPick, onClose])

  return (
    <div className="overlay" onClick={onClose}>
      <div className="gallery-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Theme gallery">
        <div className="gallery-head">
          <div>
            <div className="eyebrow">Appearance</div>
            <div className="focus-title">Eleven themes, eleven design languages</div>
            <p className="gallery-lede">
              Each one changes the type pairing, the colour system, the border and radius language, the shadows and the
              density. Click to apply - it saves itself and survives a restart. Arrows move, Enter applies.
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close gallery">
            <Icon name="close" size={14} />
          </button>
        </div>

        <div className="gallery-grid" ref={gridRef}>
          {THEMES.map((t, i) => (
            <button
              key={t.id}
              type="button"
              className={'gcard' + (t.id === current ? ' is-current' : '') + (i === focus ? ' is-focus' : '')}
              onClick={() => onPick(t.id)}
              onMouseEnter={() => setFocus(i)}
            >
              <Preview theme={t} />
              <div className="gmeta">
                <span className="gname">
                  {t.name}
                  {t.id === current ? <span className="gbadge">in use</span> : null}
                  <span className="gscheme">{t.scheme}</span>
                </span>
                <span className="gtag">{t.tagline}</span>
              </div>
            </button>
          ))}
        </div>

        <div className="gallery-foot">
          <button className="ghost-btn sm" onClick={onClose}>Done</button>
          <span className="gallery-hint">Shift + T cycles without opening this</span>
        </div>
      </div>
    </div>
  )
}
