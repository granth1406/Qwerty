import React from 'react'

// The day gauge: a dial with minute-style ticks around it.
export default function ProgressRing({ pct = 0, size = 92, stroke = 5, label, sub }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(100, pct))
  const offset = c - (clamped / 100) * c
  const ticks = Array.from({ length: 40 }, (_, i) => i)
  const cx = size / 2
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {ticks.map((i) => {
          const a = (i / 40) * Math.PI * 2 - Math.PI / 2
          const outer = size / 2 - 1
          const inner = outer - (i % 10 === 0 ? 6 : 3)
          return (
            <line
              key={i}
              className="ring-tick"
              x1={cx + Math.cos(a) * inner}
              y1={cx + Math.sin(a) * inner}
              x2={cx + Math.cos(a) * outer}
              y2={cx + Math.sin(a) * outer}
              strokeWidth="1"
              strokeLinecap="round"
            />
          )
        })}
        <circle cx={cx} cy={cx} r={r} className="ring-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          className="ring-fill"
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cx})`}
        />
      </svg>
      <div className="ring-label">
        <strong>
          {label !== undefined ? label : clamped}
          <em>%</em>
        </strong>
        {sub ? <span>{sub}</span> : null}
      </div>
    </div>
  )
}
