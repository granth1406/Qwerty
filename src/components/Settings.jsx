import React from 'react'
import Icon from './Icon.jsx'
import { DEGREES, EXAM_TYPES, SCHOOL_CLASSES, SEMESTERS } from '../lib/academics.mjs'
import { themeById } from '../lib/themes.mjs'

export default function Settings({
  state,
  info,
  onChange,
  onProfile,
  onTargetExam,
  onOpenThemes,
  onRunSetup,
  onClose,
  onExport,
  onImport,
  onReveal
}) {
  const s = state.settings
  const p = state.profile
  const exam = state.targetExam
  const theme = themeById(s.theme)
  const isSchool = p.level === 'school'

  return (
    <div className="popover-wrap">
      <div className="popover-scrim" onClick={onClose} />
      <div className="popover">
        <div className="popover-head">
          <span className="card-title">Settings</span>
          <button className="icon-btn xs" onClick={onClose} aria-label="Close">
            <Icon name="close" size={11} />
          </button>
        </div>

        {s.setupSkipped ? (
          <div className="popover-note">
            <div className="popover-k">Setup skipped</div>
            <div className="popover-v">
              Qwerty started on defaults: {isSchool
                ? `school, class ${p.schoolClass || '-'}, ${p.targetValue || '-'}% target`
                : `${p.degree || 'degree not set'}, semester ${p.semester}, CGPA target ${p.targetValue ? p.targetValue.toFixed(2) : '-'}`}.
              Change any of it below, or run setup again at the bottom.
            </div>
          </div>
        ) : null}

        <div className="popover-group">Appearance</div>
        <div className="popover-row">
          <div>
            <div className="popover-k">{theme.name}</div>
            <div className="popover-v">{theme.tagline}</div>
          </div>
          <button className="ghost-btn sm" onClick={onOpenThemes}>
            Gallery <kbd>⇧T</kbd>
          </button>
        </div>

        <div className="popover-sep" />

        <div className="popover-group">Who this is for</div>
        <label className="field">
          <span>Name</span>
          <input value={p.name} onChange={(e) => onProfile({ name: e.target.value })} placeholder="What should Qwerty call you?" />
        </label>
        <label className="field">
          <span>School or college</span>
          <select value={p.level} onChange={(e) => onProfile({ level: e.target.value, semester: e.target.value === 'school' ? 1 : p.semester })}>
            <option value="">Not set</option>
            <option value="school">School</option>
            <option value="college">College</option>
          </select>
        </label>

        {isSchool ? (
          <div className="field-row">
            <label className="field">
              <span>Class</span>
              <select value={p.schoolClass} onChange={(e) => onProfile({ schoolClass: e.target.value })}>
                {SCHOOL_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Board</span>
              <input value={p.board} onChange={(e) => onProfile({ board: e.target.value })} />
            </label>
          </div>
        ) : (
          <>
            <label className="field">
              <span>Degree</span>
              <input value={p.degree} onChange={(e) => onProfile({ degree: e.target.value })} list="settings-degrees" />
              <datalist id="settings-degrees">
                {DEGREES.map((d) => <option key={d} value={d} />)}
              </datalist>
            </label>
            <label className="field">
              <span>Semester</span>
              <select value={String(p.semester)} onChange={(e) => onProfile({ semester: Number(e.target.value) })}>
                {SEMESTERS.map((n) => <option key={n} value={n}>Semester {n}</option>)}
              </select>
            </label>
          </>
        )}

        <div className="popover-group">Target</div>
        <div className="field-row">
          <label className="field">
            <span>{isSchool ? 'Percentage' : 'CGPA'}</span>
            <input
              type="number"
              step={isSchool ? '1' : '0.05'}
              min="0"
              max={isSchool ? 100 : 10}
              value={p.targetValue}
              onChange={(e) => onProfile({ targetValue: Number(e.target.value), targetKind: isSchool ? 'percentage' : 'cgpa' })}
            />
          </label>
          <label className="field">
            <span>Focus length (min)</span>
            <input type="number" step="5" min="5" max="180" value={s.focusMinutes} onChange={(e) => onChange({ focusMinutes: Number(e.target.value) })} />
          </label>
        </div>

        <div className="popover-group">Preparing for</div>
        <label className="field">
          <span>Exam type</span>
          <select value={exam.type} onChange={(e) => onTargetExam({ type: e.target.value })}>
            {EXAM_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Name</span>
          <input value={exam.name} onChange={(e) => onTargetExam({ name: e.target.value })} placeholder="Semester exams" />
        </label>
        <div className="field-row">
          <label className="field">
            <span>First date</span>
            <input type="date" value={exam.date || ''} onChange={(e) => onTargetExam({ date: e.target.value || null })} />
          </label>
          <label className="field">
            <span>Last date</span>
            <input type="date" value={exam.endDate || ''} onChange={(e) => onTargetExam({ endDate: e.target.value || null })} />
          </label>
        </div>

        <div className="popover-sep" />

        <div className="popover-group">Preferences</div>
        <label className="field">
          <span>Default reminder</span>
          <select value={String(s.defaultRemind)} onChange={(e) => onChange({ defaultRemind: Number(e.target.value) })}>
            <option value="0">Off</option>
            <option value="5">5 min before</option>
            <option value="10">10 min before</option>
            <option value="15">15 min before</option>
            <option value="30">30 min before</option>
          </select>
        </label>
        <div className="field-row">
          <label className="field">
            <span>Clock</span>
            <select value={s.clock} onChange={(e) => onChange({ clock: e.target.value })}>
              <option value="12">12 hour</option>
              <option value="24">24 hour</option>
            </select>
          </label>
          <label className="field">
            <span>Week starts</span>
            <select value={String(s.weekStart)} onChange={(e) => onChange({ weekStart: Number(e.target.value) })}>
              <option value="1">Monday</option>
              <option value="0">Sunday</option>
            </select>
          </label>
        </div>

        <div className="popover-sep" />

        <div className="popover-group">Your data</div>
        <div className="popover-row">
          <div>
            <div className="popover-k">Data file</div>
            <div className="popover-v mono">{info && info.dataPath ? info.dataPath : 'localStorage'}</div>
          </div>
          <button className="ghost-btn sm" onClick={onReveal}>
            <Icon name="folder" size={12} /> Show
          </button>
        </div>

        <div className="popover-row">
          <div>
            <div className="popover-k">Export</div>
            <div className="popover-v">Write everything to a JSON file</div>
          </div>
          <button className="ghost-btn sm" onClick={onExport}>
            <Icon name="save" size={12} /> Export
          </button>
        </div>

        <div className="popover-row">
          <div>
            <div className="popover-k">Import</div>
            <div className="popover-v">Load a Qwerty JSON file, replacing this</div>
          </div>
          <button className="ghost-btn sm" onClick={onImport}>
            <Icon name="folder" size={12} /> Import
          </button>
        </div>

        <div className="popover-row">
          <div>
            <div className="popover-k">Setup</div>
            <div className="popover-v">Change level, course, exam or results again</div>
          </div>
          <button className="ghost-btn sm" onClick={onRunSetup}>Run again</button>
        </div>

        <div className="popover-foot">Offline. No account, no sync. Everything lives in that one file.</div>
      </div>
    </div>
  )
}
