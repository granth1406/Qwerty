import React, { useMemo, useState } from 'react'
import { parseQuickAdd } from '../lib/parse.mjs'
import { fmtTime, dayLabel } from '../lib/dates.mjs'

// The command bar. Same parser, same handler as before - only the shell changed.
export default function QuickAdd({ onAdd, inputRef, clock = '12' }) {
  const [value, setValue] = useState('')
  const [focused, setFocused] = useState(false)
  const parsed = useMemo(() => (value.trim() ? parseQuickAdd(value) : null), [value])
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
      <div className={'quickadd-hint' + (parsed ? ' is-live' : '')} aria-live="polite">
        {parsed ? (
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
