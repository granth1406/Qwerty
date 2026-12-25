import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { BOARDS, DEGREES, ENTRANCE_EXAMS, EXAM_TYPES, SCHOOL_CLASSES, SEMESTERS } from '../lib/academics.mjs'
import { makeSubject } from '../lib/subjects.mjs'
import { todayKey } from '../lib/dates.mjs'

const STEPS = ['You', 'Course', 'Target exam', 'Subjects', 'Result target', 'Past results']

const blankRow = () => ({ name: '', credits: '3', exam: '' })

export default function Setup({ initial, onFinish, onSkip }) {
  const [step, setStep] = useState(0)
  const [level, setLevel] = useState('')
  const [schoolClass, setSchoolClass] = useState('')
  const [board, setBoard] = useState(initial.profile.board)
  const [degree, setDegree] = useState('')
  const [semester, setSemester] = useState(initial.profile.semester || 1)
  const [examType, setExamType] = useState(initial.targetExam.type)
  const [examName, setExamName] = useState(initial.targetExam.name)
  const [examDate, setExamDate] = useState(initial.targetExam.date || '')
  const [examEnd, setExamEnd] = useState(initial.targetExam.endDate || '')
  const [rows, setRows] = useState(() => (initial.subjects.length ? initial.subjects.map((s) => ({ name: s.name, credits: String(s.credits), exam: s.exam || '' })) : [blankRow(), blankRow(), blankRow()]))
  const [targetValue, setTargetValue] = useState(initial.profile.setupDone && initial.profile.targetValue ? String(initial.profile.targetValue) : '')
  const [sgpas, setSgpas] = useState(() => (initial.results.semesters.length ? initial.results.semesters.map((r) => ({ label: r.label, sgpa: String(r.sgpa) })) : [{ label: '', sgpa: '' }]))
  const [marks, setMarks] = useState(() => (initial.results.subjects.length ? initial.results.subjects.map((r) => ({ name: r.name, marks: String(r.marks ?? ''), outOf: String(r.outOf || 100) })) : []))

  const isSchool = level === 'school'
  const targetKind = isSchool ? 'percentage' : 'cgpa'
  const stepOk = useMemo(() => {
    if (step === 0) return level === 'school' || level === 'college'
    if (step === 1) return isSchool ? Boolean(schoolClass) : Boolean(degree.trim())
    if (step === 4) {
      const v = Number(targetValue)
      return Number.isFinite(v) && v > 0 && v <= (isSchool ? 100 : 10)
    }
    return true
  }, [step, level, schoolClass, degree, targetValue, isSchool])

  const setRow = (i, patch) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)))
  const addRow = () => setRows((r) => [...r, blankRow()])
  const dropRow = (i) => setRows((r) => (r.length > 1 ? r.filter((_, j) => j !== i) : r))

  const finish = () => {
    if (!(level === 'school' || level === 'college')) return
    if (isSchool ? !schoolClass : !degree.trim()) return
    const subjects = rows
      .filter((r) => r.name.trim())
      .map((r) =>
        makeSubject({
          name: r.name.trim(),
          credits: Number(r.credits) || 0,
          exam: r.exam || null
        })
      )
    const profile = {
      level,
      schoolClass,
      board,
      degree,
      semester: isSchool ? 1 : semester,
      targetKind,
      targetValue: Number(targetValue) || 0,
      setupDone: true
    }
    const targetExam = {
      type: examType,
      name: examName.trim() || (examType === 'semester' ? 'Semester exams' : examType === 'board' ? 'Board exams' : examType === 'entrance' ? 'Entrance exam' : 'Certification'),
      date: examDate || null,
      endDate: examEnd || examDate || null
    }
    const results = isSchool
      ? { semesters: [], subjects: marks.filter((m) => m.name.trim() && m.marks !== '').map((m) => ({ name: m.name.trim(), marks: Number(m.marks), outOf: Number(m.outOf) || 100 })) }
      : { semesters: sgpas.filter((s) => s.sgpa !== '' && Number.isFinite(Number(s.sgpa))).map((s, i) => ({ label: s.label.trim() || `Sem ${i + 1}`, sem: null, sgpa: Number(s.sgpa) })), subjects: [] }
    onFinish({ profile, subjects, targetExam, results })
  }

  const next = () => {
    if (!stepOk) return
    if (step < STEPS.length - 1) setStep(step + 1)
    else finish()
  }
  const back = () => (step > 0 ? setStep(step - 1) : null)

  return (
    <div className="setup-wrap">
      <div className="setup-panel" role="dialog" aria-label="Set up Qwerty">
        <div className="setup-head">
          <div>
            <div className="eyebrow">First run</div>
            <h1 className="setup-title">Tell Qwerty what you are studying</h1>
            <p className="setup-help" style={{ marginTop: 6 }}>
              Six short questions. Everything lands in the same file the app already uses, and every answer stays editable
              in Settings afterwards.
            </p>
            <p className="setup-help setup-skip-note">
              In a hurry? Skip for now starts Qwerty on college defaults - B.E. CSE, semester 5, CGPA target 9.00 -
              and every one of them stays editable in Settings.
            </p>
          </div>
        </div>

        <div className="setup-steps">
          {STEPS.map((label, i) => (
            <span key={label} className={'setup-step' + (i < step ? ' is-done' : i === step ? ' is-now' : '')}>
              <i>{i < step ? '✓' : i + 1}</i>
              {label}
            </span>
          ))}
        </div>

        <div className="setup-body">
          {step === 0 ? (
            <>
              <div className="setup-q">Are you in school or college?</div>
              <div className="setup-opts">
                <button className={'setup-opt' + (isSchool ? ' is-active' : '')} onClick={() => setLevel('school')}>
                  <b>School</b>
                  <span>Class, board, percentage target</span>
                </button>
                <button className={'setup-opt' + (level === 'college' ? ' is-active' : '')} onClick={() => setLevel('college')}>
                  <b>College</b>
                  <span>Degree, semester, CGPA target</span>
                </button>
              </div>
              <p className="setup-note">Choose school or college to continue. This only changes the words and the maths - subjects, exams and study blocks work the same way for both.</p>
            </>
          ) : null}

          {step === 1 && isSchool ? (
            <>
              <div className="setup-q">Which class, and which board?</div>
              <p className="setup-help">Choose a class to continue.</p>
              <div className="setup-opts">
                {SCHOOL_CLASSES.map((c) => (
                  <button key={c} className={'setup-opt' + (schoolClass === c ? ' is-active' : '')} onClick={() => setSchoolClass(c)}>
                    <b>Class {c}</b>
                  </button>
                ))}
              </div>
              <div className="chip-row">
                {BOARDS.map((b) => (
                  <button key={b} className={'pick' + (board === b ? ' is-active' : '')} onClick={() => setBoard(b)}>{b}</button>
                ))}
              </div>
            </>
          ) : null}

          {step === 1 && !isSchool ? (
            <>
              <div className="setup-q">What are you studying, and which semester?</div>
              <div className="setup-fields">
                <label className="field">
                  <span>Degree</span>
                  <input value={degree} onChange={(e) => setDegree(e.target.value)} list="degree-list" />
                  <datalist id="degree-list">
                    {DEGREES.map((d) => <option key={d} value={d} />)}
                  </datalist>
                </label>
              </div>
              <div className="setup-q" style={{ fontSize: 12 }}>Semester</div>
              <div className="chip-row">
                {SEMESTERS.map((n) => (
                  <button key={n} className={'pick' + (semester === n ? ' is-active' : '')} onClick={() => setSemester(n)}>{n}</button>
                ))}
              </div>
              <p className="setup-note">Enter a degree name to continue. Each semester keeps its own subjects, so next semester you switch instead of editing code.</p>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="setup-q">What are you preparing for?</div>
              <div className="setup-opts">
                {EXAM_TYPES.map((t) => (
                  <button key={t.id} className={'setup-opt' + (examType === t.id ? ' is-active' : '')} onClick={() => setExamType(t.id)}>
                    <b>{t.label}</b>
                    <span>{t.hint}</span>
                  </button>
                ))}
              </div>
              <div className="setup-fields">
                <label className="field">
                  <span>Name</span>
                  <input
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder={examType === 'entrance' ? 'JEE Main' : examType === 'semester' ? 'Semester exams' : 'Board exams'}
                    list="exam-name-list"
                  />
                  <datalist id="exam-name-list">
                    {(examType === 'entrance' ? ENTRANCE_EXAMS : []).map((n) => <option key={n} value={n} />)}
                  </datalist>
                </label>
                <label className="field">
                  <span>First date</span>
                  <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
                </label>
                <label className="field">
                  <span>Last date</span>
                  <input type="date" value={examEnd} onChange={(e) => setExamEnd(e.target.value)} />
                </label>
              </div>
              <p className="setup-note">
                {examType === 'semester' || examType === 'board'
                  ? 'Subject exams keep their own dates. This range is the one countdown the app points at.'
                  : 'One target exam, with your subjects underneath it. The plan points at this date.'}
              </p>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="setup-q">Which subjects?</div>
              <p className="setup-help">Add what you are taking this semester. Credits weight the study plan; exam dates are optional and can be filled in later.</p>
              <div className="setup-list">
                {rows.map((r, i) => (
                  <div key={i} className="setup-srow">
                    <input value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} placeholder="Subject name" />
                    <input value={r.credits} onChange={(e) => setRow(i, { credits: e.target.value })} placeholder="Credits" inputMode="numeric" />
                    <input type="date" value={r.exam} onChange={(e) => setRow(i, { exam: e.target.value })} />
                    <button className="icon-btn xs" onClick={() => dropRow(i)} aria-label="Remove subject">
                      <Icon name="close" size={11} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="setup-add">
                <button className="ghost-btn sm" onClick={addRow}>
                  <Icon name="plus" size={12} /> Add another
                </button>
                <button className="ghost-btn sm" onClick={() => setRows([blankRow()])}>Clear</button>
              </div>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <div className="setup-q">What number are you aiming at?</div>
              <div className="setup-target">
                <input
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  inputMode="decimal"
                  aria-label="Target"
                />
                <span className="setup-help">{isSchool ? 'percent overall' : 'CGPA, out of 10'}</span>
              </div>
              <p className="setup-note">
                {isSchool
                  ? 'Qwerty works out the average you need across your remaining exams to land on this percentage.'
                  : 'Qwerty works out the SGPA you need this semester to finish on this CGPA, from the SGPAs you enter next.'}
              </p>
            </>
          ) : null}

          {step === 5 ? (
            <>
              <div className="setup-q">Any past results? Optional.</div>
              <p className="setup-help">
                {isSchool
                  ? 'Marks per subject from your last exam. This is what turns "study everything" into "study the subject that is dragging".'
                  : 'SGPA per semester so far. From these Qwerty works out the gap to your target and what this semester needs to close it.'}
              </p>
              {isSchool ? (
                <div className="setup-list">
                  {marks.map((m, i) => (
                    <div key={i} className="setup-srow">
                      <input
                        value={m.name}
                        onChange={(e) => setMarks((rs) => rs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                        placeholder="Subject"
                        list="marks-subject-list"
                      />
                      <input
                        value={m.marks}
                        onChange={(e) => setMarks((rs) => rs.map((x, j) => (j === i ? { ...x, marks: e.target.value } : x)))}
                        placeholder="Marks"
                        inputMode="numeric"
                      />
                      <input
                        value={m.outOf}
                        onChange={(e) => setMarks((rs) => rs.map((x, j) => (j === i ? { ...x, outOf: e.target.value } : x)))}
                        placeholder="Out of"
                        inputMode="numeric"
                      />
                      <button className="icon-btn xs" onClick={() => setMarks((rs) => rs.filter((_, j) => j !== i))} aria-label="Remove row">
                        <Icon name="close" size={11} />
                      </button>
                    </div>
                  ))}
                  <datalist id="marks-subject-list">
                    {rows.filter((r) => r.name).map((r) => <option key={r.name} value={r.name} />)}
                  </datalist>
                  <div className="setup-add">
                    <button className="ghost-btn sm" onClick={() => setMarks((rs) => [...rs, { name: '', marks: '', outOf: '100' }])}>
                      <Icon name="plus" size={12} /> Add a subject
                    </button>
                  </div>
                </div>
              ) : (
                <div className="setup-list">
                  {sgpas.map((s, i) => (
                    <div key={i} className="setup-srow">
                      <input
                        value={s.label}
                        onChange={(e) => setSgpas((rs) => rs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                        placeholder="Semester"
                      />
                      <input
                        value={s.sgpa}
                        onChange={(e) => setSgpas((rs) => rs.map((x, j) => (j === i ? { ...x, sgpa: e.target.value } : x)))}
                        placeholder="SGPA"
                        inputMode="decimal"
                      />
                      <span />
                      <button className="icon-btn xs" onClick={() => setSgpas((rs) => rs.filter((_, j) => j !== i))} aria-label="Remove row">
                        <Icon name="close" size={11} />
                      </button>
                    </div>
                  ))}
                  <div className="setup-add">
                    <button className="ghost-btn sm" onClick={() => setSgpas((rs) => [...rs, { label: '', sgpa: '' }])}>
                      <Icon name="plus" size={12} /> Add a semester
                    </button>
                  </div>
                </div>
              )}
              <p className="setup-note">Skip this and the app still works - it just weights study blocks by credits and days left instead of by your weak spots.</p>
            </>
          ) : null}
        </div>

        <div className="setup-foot">
          <button className="ghost-btn sm" onClick={back} disabled={step === 0}>
            Back
          </button>
          <span className="setup-note">{step + 1} of {STEPS.length} · {todayKey()}</span>
          <div className="setup-foot-right">
            <button className="ghost-btn sm setup-skip" onClick={onSkip} title="Start with defaults and change them later">
              Skip for now
            </button>
            <button className="primary-btn" onClick={next} disabled={!stepOk}>
              {step === STEPS.length - 1 ? 'Finish setup' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
