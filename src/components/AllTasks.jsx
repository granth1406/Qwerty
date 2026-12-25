import React, { useMemo } from 'react'
import Icon from './Icon.jsx'
import { EmptyState, TaskRow } from './TaskItem.jsx'
import { CATEGORIES, sortTasks } from '../lib/model.mjs'
import { dayLabel, diffDays, longDate, todayKey } from '../lib/dates.mjs'

const STATUS = [
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
  { id: 'all', label: 'All' }
]

export default function AllTasks({ tasks, query, setQuery, filters, setFilters, settings, now, onOpen, onToggle, onAdd, selectedId, searchRef }) {
  const today = todayKey(now)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sortTasks(
      tasks.filter((t) => {
        if (filters.status === 'open' && t.done) return false
        if (filters.status === 'done' && !t.done) return false
        if (filters.category !== 'all' && t.category !== filters.category) return false
        if (filters.priority !== 'all' && t.priority !== filters.priority) return false
        if (!q) return true
        return (
          t.title.toLowerCase().includes(q) ||
          String(t.notes || '').toLowerCase().includes(q) ||
          String(t.subject || '').toLowerCase().includes(q) ||
          String(t.project || '').toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        )
      })
    )
  }, [tasks, query, filters])

  const groups = useMemo(() => {
    const map = new Map()
    for (const t of filtered) {
      if (!map.has(t.date)) map.set(t.date, [])
      map.get(t.date).push(t)
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  }, [filtered])

  return (
    <div className="view tasks-view">
      <header className="page-head">
        <div>
          <div className="eyebrow">Everything</div>
          <h1 className="page-title">All tasks</h1>
          <p className="lede">
            {tasks.filter((t) => !t.done).length} open <span className="dot-sep">·</span> {tasks.filter((t) => t.done).length} done
          </p>
        </div>
      </header>

      <div className="filter-bar">
        <div className="search">
          <Icon name="search" size={13} />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, subjects, notes"
            aria-label="Search tasks"
          />
          {query ? (
            <button className="icon-btn xs" onClick={() => setQuery('')} aria-label="Clear search">
              <Icon name="close" size={11} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <div className="segmented">
          {STATUS.map((s) => (
            <button key={s.id} className={filters.status === s.id ? 'is-active' : ''} onClick={() => setFilters({ ...filters, status: s.id })}>
              {s.label}
            </button>
          ))}
        </div>
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} aria-label="Filter by category">
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })} aria-label="Filter by priority">
          <option value="all">Any priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <span className="filter-count mono">{filtered.length}</span>
      </div>

      {groups.length === 0 ? (
        <EmptyState icon="search" title="Nothing matches" body="Try a different search or filter." />
      ) : (
        <div className="task-groups">
          {groups.map(([date, items]) => {
            const d = diffDays(date, today)
            return (
              <section key={date} className="task-group">
                <div className="group-head">
                  <span className={'group-label' + (d < 0 ? ' is-past' : d === 0 ? ' is-today' : '')}>{dayLabel(date, today)}</span>
                  <span className="group-date mono">{longDate(date)}</span>
                  <span className="group-count mono">{items.length}</span>
                </div>
                {items.map((t) => (
                  <TaskRow key={t.id} task={t} clock={settings.clock} now={now} onToggle={onToggle} onOpen={onOpen} selected={selectedId === t.id} />
                ))}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
