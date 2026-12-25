import React, { useEffect } from 'react'
import Icon from './Icon.jsx'

function Row({ label, file, now }) {
  return (
    <div className="imp-row">
      <span className="imp-k">{label}</span>
      <span className="imp-v mono">{file}</span>
      <span className="imp-v mono dim">{now}</span>
    </div>
  )
}

// Shown before an import replaces anything. It says what is in the file, what
// is in the app right now, and that there is no undo.
export default function ImportDialog({ file, incoming, current, onConfirm, onCancel }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const name = String(file || '').split(/[\\/]/).pop() || 'data file'

  return (
    <div className="popover-wrap">
      <div className="popover-scrim is-modal" onClick={onCancel} />
      <div className="imp-modal" role="dialog" aria-label="Import Qwerty data">
        <div className="imp-head">
          <div>
            <div className="eyebrow">Import</div>
            <h2 className="imp-title">Replace everything with this file?</h2>
          </div>
          <button className="icon-btn xs" onClick={onCancel} aria-label="Close">
            <Icon name="close" size={11} />
          </button>
        </div>

        <div className="imp-file mono" title={file}>
          {name}
        </div>

        <div className="imp-table">
          <div className="imp-row imp-row-head">
            <span className="imp-k" />
            <span className="imp-v">In the file</span>
            <span className="imp-v">In Qwerty now</span>
          </div>
          <Row label="Subjects" file={incoming.subjects} now={current.subjects} />
          <Row label="Past results" file={incoming.results} now={current.results} />
          <Row label="Tasks" file={incoming.tasks} now={current.tasks} />
          <Row label="Projects" file={incoming.projects} now={current.projects} />
        </div>

        <p className="imp-note">
          Importing replaces your current subjects, results, tasks and projects with what is in this file. There is no undo,
          so export first if you might want today's data back.
        </p>

        <div className="imp-actions">
          <button className="ghost-btn sm" onClick={onCancel}>
            Cancel
          </button>
          <button className="primary-btn sm" onClick={onConfirm}>
            Replace everything
          </button>
        </div>
      </div>
    </div>
  )
}
