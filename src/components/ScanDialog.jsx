import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { canScan, onScanProgress, pickScanImage, recognizeImage } from '../lib/api.mjs'
import { blobToBytes, prepareImage } from '../lib/preprocess.mjs'
import { GRADE_OPTIONS, GRADE_POINTS, parseScorecard, summarizeScan } from '../lib/scorecard.mjs'

const SEM_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8]

function editableRow(row, key) {
  return {
    key,
    include: true,
    code: row.code || '',
    name: row.name || '',
    credits: row.credits == null ? '' : String(row.credits),
    grade: row.grade || '',
    sem: row.sem == null ? '' : String(row.sem),
    flags: row.flags || [],
    confidence: row.confidence,
    raw: row.raw || ''
  }
}

function rowProblem(row) {
  if (!row.include) return null
  if (!row.name.trim()) return 'needs a subject name'
  if (!(Number(row.sem) >= 1 && Number(row.sem) <= 12)) return 'needs a semester'
  if (row.credits !== '' && !Number.isFinite(Number(row.credits))) return 'credits is not a number'
  if (row.grade && !GRADE_OPTIONS.includes(row.grade)) return 'grade is not on the scale'
  return null
}

// The scan flow: photo in, rows out, nothing saved until the person says so.
export default function ScanDialog({ defaultSemester = 1, onSave, onClose }) {
  const [phase, setPhase] = useState('empty')
  const [image, setImage] = useState(null)
  const [parsed, setParsed] = useState(null)
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [showRaw, setShowRaw] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase !== 'working') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, phase])

  useEffect(() => onScanProgress((p) => setProgress(p)), [])

  const runScan = useCallback(
    async (source, label) => {
      setPhase('working')
      setError('')
      setProgress({ status: 'preparing', progress: 0 })
      try {
        const prepared = await prepareImage(source)
        const previewUrl = URL.createObjectURL(prepared.blob)
        setImage({ url: previewUrl, name: label, angle: prepared.angle, width: prepared.width, height: prepared.height })
        const bytes = await blobToBytes(prepared.blob)
        const res = await recognizeImage(bytes)
        if (!res || !res.ok) {
          setError((res && res.error) || 'The scan failed')
          setPhase('empty')
          return
        }
        const result = parseScorecard(res.words || [])
        setParsed(result)
        setRows(result.rows.map((r, i) => editableRow(r, `r${i}`)))
        setPhase('review')
      } catch (err) {
        setError(String((err && err.message) || err))
        setPhase('empty')
      } finally {
        setProgress(null)
      }
    },
    []
  )

  const pick = useCallback(async () => {
    const res = await pickScanImage()
    if (!res || res.ok === false) {
      setError((res && res.error) || 'Could not open that image')
      return
    }
    if (res.canceled) return
    await runScan(res.dataUrl, res.name || 'photo')
  }, [runScan])

  // Paste and drop are the two ways a screenshot arrives.
  useEffect(() => {
    const onPaste = (e) => {
      if (phase === 'working') return
      const items = (e.clipboardData && e.clipboardData.items) || []
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            runScan(file, 'pasted image')
            return
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [phase, runScan])

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
    if (file && String(file.type).startsWith('image/')) runScan(file, file.name)
    else if (file) setError('That file is not an image')
  }

  const update = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const summary = useMemo(() => (parsed ? summarizeScan(parsed) : null), [parsed])
  const included = rows.filter((r) => r.include)
  const problems = rows.filter((r) => rowProblem(r))

  const bySemester = useMemo(() => {
    const map = new Map()
    for (const r of rows) {
      const key = String(r.sem || '')
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(r)
    }
    return [...map.entries()].sort((a, b) => (Number(a[0]) || 99) - (Number(b[0]) || 99))
  }, [rows])

  const footerFor = (sem) => (parsed && parsed.semesters ? parsed.semesters.find((s) => String(s.sem) === String(sem)) : null)

  const save = () => {
    const clean = included
      .map((r) => ({
        code: r.code.trim() ? r.code.trim().toUpperCase() : null,
        name: r.name.trim(),
        credits: r.credits === '' ? null : Number(r.credits),
        grade: r.grade || null,
        sem: Number(r.sem)
      }))
      .filter((r) => r.name && r.sem >= 1 && r.sem <= 12)
    onSave({ rows: clean, semesters: (parsed && parsed.semesters) || [] })
  }

  const setMissingSemesters = (value) => {
    setRows((rs) => rs.map((r) => (r.sem ? r : { ...r, sem: String(value) })))
  }

  const missingSem = rows.filter((r) => !r.sem).length

  return (
    <div className="popover-wrap">
      <div className="popover-scrim is-modal" onClick={phase === 'working' ? undefined : onClose} />
      <div className="scan-modal" role="dialog" aria-label="Scan a scorecard">
        <div className="scan-head">
          <div>
            <div className="eyebrow">Scan</div>
            <h2 className="imp-title">
              {phase === 'review' ? 'Check what was read' : 'Read a scorecard photo'}
            </h2>
            {phase === 'review' && summary ? (
              <p className="scan-lede">
                {summary.rows} row{summary.rows === 1 ? '' : 's'} found across{' '}
                {summary.semesters.length || 'no'} semester{summary.semesters.length === 1 ? '' : 's'}
                {summary.flagged ? `, ${summary.flagged} to check` : ''}
                {summary.unparsed ? `, ${summary.unparsed} line${summary.unparsed === 1 ? '' : 's'} not understood` : ''}.
                Nothing is saved until you press save.
              </p>
            ) : (
              <p className="scan-lede">
                A photo or screenshot of a marks card. The text is read on this machine, nothing is uploaded.
              </p>
            )}
          </div>
          <button className="icon-btn xs" onClick={onClose} aria-label="Close" disabled={phase === 'working'}>
            <Icon name="close" size={11} />
          </button>
        </div>

        {!canScan ? (
          <div className="scan-empty">
            <p className="scan-note">
              Scanning needs the desktop app. In the browser preview there is no OCR engine to read the image.
            </p>
            <button className="ghost-btn sm" onClick={onClose}>
              Close
            </button>
          </div>
        ) : null}

        {canScan && phase === 'empty' ? (
          <div
            className={`scan-drop${dragging ? ' is-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <div className="scan-drop-icon">
              <Icon name="grid" size={18} />
            </div>
            <div className="scan-drop-title">Drop a photo here</div>
            <div className="scan-drop-sub">or paste from the clipboard</div>
            <button className="primary-btn sm" onClick={pick}>
              Choose an image
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files && e.target.files[0]
                if (file) runScan(file, file.name)
                e.target.value = ''
              }}
            />
            {error ? <div className="scan-error">{error}</div> : null}
            <p className="scan-limits">
              This layout, the one with Subject Code / Subject Name / Credits / Grade / Study Period, reads cleanly.
              Other layouts are best effort: every row is shown for you to correct before it is saved.
            </p>
          </div>
        ) : null}

        {canScan && phase === 'working' ? (
          <div className="scan-working">
            {image ? <img className="scan-preview" src={image.url} alt="The scorecard being read" /> : null}
            <div className="scan-bar">
              <div className="scan-bar-fill" style={{ width: `${Math.round(((progress && progress.progress) || 0) * 100)}%` }} />
            </div>
            <div className="scan-working-text mono">
              {progress && progress.status ? progress.status : 'reading'} {progress ? `${Math.round(progress.progress * 100)}%` : ''}
            </div>
          </div>
        ) : null}

        {canScan && phase === 'review' ? (
          <>
            <div className="scan-body">
              <div className="scan-side">
                {image ? (
                  <div className="scan-shot">
                    <img src={image.url} alt="The scanned card" />
                    <div className="scan-shot-meta mono">
                      {image.width}×{image.height}
                      {image.angle ? ` · straightened ${image.angle}°` : ''}
                    </div>
                  </div>
                ) : null}
                {parsed && parsed.warnings.length ? (
                  <div className="scan-warn">
                    {parsed.warnings.map((w) => (
                      <div key={w}>{w}</div>
                    ))}
                  </div>
                ) : null}
                {missingSem ? (
                  <div className="scan-field">
                    <span>Rows with no semester</span>
                    <select value="" onChange={(e) => setMissingSemesters(Number(e.target.value))}>
                      <option value="">Set to…</option>
                      {SEM_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          Semester {n}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                {parsed && parsed.unparsed.length ? (
                  <div className="scan-unparsed">
                    <button className="ghost-btn sm wide" onClick={() => setShowRaw((v) => !v)}>
                      {showRaw ? 'Hide' : 'Show'} {parsed.unparsed.length} line
                      {parsed.unparsed.length === 1 ? '' : 's'} that were not understood
                    </button>
                    {showRaw ? (
                      <ul className="scan-raw">
                        {parsed.unparsed.map((u, i) => (
                          <li key={i} className="mono">
                            {u.text}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
                <button className="ghost-btn sm wide" onClick={pick}>
                  Scan a different photo
                </button>
              </div>

              <div className="scan-rows">
                {bySemester.map(([sem, list]) => {
                  const footer = footerFor(sem)
                  const scored = list.filter((r) => r.include && r.grade && r.credits !== '' && GRADE_POINTS[r.grade] != null)
                  const credits = scored.reduce((a, r) => a + Number(r.credits || 0), 0)
                  const computed = credits
                    ? Math.round((scored.reduce((a, r) => a + Number(r.credits || 0) * GRADE_POINTS[r.grade], 0) / credits) * 100) / 100
                    : null
                  return (
                    <div className="scan-group" key={sem || 'none'}>
                      <div className="scan-group-head">
                        <span className="scan-group-title">{sem ? `Semester ${sem}` : 'Semester unknown'}</span>
                        <span className="scan-group-meta mono">
                          {footer && footer.sgpa != null ? `card SGPA ${footer.sgpa.toFixed(2)}` : 'no SGPA on the card'}
                          {computed != null ? ` · these rows ${computed.toFixed(2)}` : ''}
                          {footer && footer.mismatch ? ' · rows do not add up' : ''}
                        </span>
                      </div>
                      {list.map((r) => {
                        const problem = rowProblem(r)
                        return (
                          <div className={`scan-row${r.include ? '' : ' is-off'}${problem ? ' has-problem' : ''}`} key={r.key}>
                            <label className="scan-check">
                              <input
                                type="checkbox"
                                checked={r.include}
                                onChange={(e) => update(r.key, { include: e.target.checked })}
                                aria-label="Include this row"
                              />
                            </label>
                            <input
                              className="scan-in mono"
                              value={r.code}
                              onChange={(e) => update(r.key, { code: e.target.value })}
                              placeholder="code"
                              aria-label="Subject code"
                            />
                            <input
                              className="scan-in scan-in-name"
                              value={r.name}
                              onChange={(e) => update(r.key, { name: e.target.value })}
                              placeholder="subject name"
                              aria-label="Subject name"
                            />
                            <input
                              className="scan-in scan-in-num mono"
                              value={r.credits}
                              onChange={(e) => update(r.key, { credits: e.target.value })}
                              placeholder="cr"
                              aria-label="Credits"
                            />
                            <select
                              className="scan-in scan-in-grade mono"
                              value={r.grade}
                              onChange={(e) => update(r.key, { grade: e.target.value })}
                              aria-label="Grade"
                            >
                              <option value="">—</option>
                              {GRADE_OPTIONS.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                            </select>
                            <select
                              className="scan-in scan-in-sem mono"
                              value={r.sem}
                              onChange={(e) => update(r.key, { sem: e.target.value })}
                              aria-label="Semester"
                            >
                              <option value="">—</option>
                              {SEM_OPTIONS.map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                            <span className="scan-flags" title={problem || (r.flags || []).join(', ')}>
                              {problem ? <span className="scan-flag is-bad">{problem}</span> : null}
                              {!problem && r.flags && r.flags.length ? <span className="scan-flag">{r.flags[0]}</span> : null}
                              {r.flags && r.flags.length > 1 && !problem ? <span className="scan-flag">+{r.flags.length - 1}</span> : null}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
                {!rows.length ? (
                  <p className="scan-note">
                    No rows came out of that image. Try a straighter, closer photo, or add the subjects by hand in Settings.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="scan-actions">
              <span className="scan-count mono">
                {included.length} of {rows.length} rows · {problems.length ? `${problems.length} still need a look` : 'all fields filled'}
              </span>
              <div className="scan-actions-right">
                <button className="ghost-btn sm" onClick={onClose}>
                  Cancel
                </button>
                <button className="primary-btn sm" onClick={save} disabled={!included.length || problems.length > 0}>
                  Save {included.length} row{included.length === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
