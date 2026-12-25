import React, { useMemo, useState } from 'react'
import { parseQuickAdd } from '../lib/parse.mjs'
import { fmtTime, dayLabel } from '../lib/dates.mjs'
import { THEMES } from '../lib/themes.mjs'

// The command bar. Same parser, same handler as before - only the shell changed.
export default function QuickAdd({ onAdd, inputRef, clock = '12' }) {
  const [value, setValue] = useState('')
  const [focused, setFocused] = useState(false)
  const parsed = useMemo(() => (value.trim() ? parseQuickAdd(value) : null), [value])
  // "theme ..." is a command, not a task: it opens the gallery or switches theme.
  const cmd = useMemo(() => {
    const m = value.trim().match(/^\/?theme\b\s*(.*)$/i)
    if (!m) return null
    const q = m[1].trim().toLowerCase()
    return { q, hits: q ? THEMES.filter((t) => t.id.includes(q) || t.name.toLowerCase().includes(q)) : THEMES }
  }, [value])

  const submit = () => {
    const text = value.trim()
    if (!text) return
    onAdd(text)
    setValue('')
  }

  const bits = []
  if (parsed) {
    bits.push({ text: dayLabel(parsed.date), key: true })
    if (parsed.time) bits.push({ text: fmtTime(parsed.time, clock) })
    if (parsed.duration) bits.push({ text: `${parsed.duration}m` })
    if (parsed.recurrence) bits.push({ text: parsed.recurrence.freq })
    if (parsed.priority === 'high') bits.push({ text: 'high', key: true })
    if (parsed.category) bits.push({ text: parsed.category })
  }

  return (
    <div className="quickadd">
      <div className="quickadd-box">
        <span className="cmd-key">⌘K</span>
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
            if (e.key === 'Escape') {
              setValue('')
              e.currentTarget.blur()
            }
          }}
          placeholder="Add a task — revision tomorrow 6pm #study !high"
          aria-label="Quick add a task"
          spellCheck={false}
        />
        <kbd className="cmd-enter">↵</kbd>
      </div>
      <div className={'quickadd-hint' + (parsed || cmd ? ' is-live' : '')} aria-live="polite">
        {cmd ? (
          <>
            <span className="qa-title">{cmd.q ? 'Switch theme' : 'Themes'}</span>
            {cmd.hits.slice(0, 6).map((t, i) => (
              <span key={t.id} className={'qa-bit' + (i === 0 ? ' is-key' : '')}>{t.name}</span>
            ))}
            {!cmd.hits.length ? <span className="qa-bit">no match</span> : null}
          </>
        ) : parsed ? (
          <>
            <span className="qa-title">{parsed.title || 'New task'}</span>
            {bits.map((b, i) => (
              <span key={b.text + i} className={'qa-bit' + (b.key ? ' is-key' : '')}>
                {b.text}
              </span>
            ))}
          </>
        ) : null}
      </div>
    </div>
  )
}
