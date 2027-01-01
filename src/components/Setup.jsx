import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { DEGREES, SEMESTERS } from '../lib/academics.mjs'
import { makeSubject } from '../lib/subjects.mjs'
import { todayKey } from '../lib/dates.mjs'

// ============================================================
// First run. College only for now: three questions, one screen
// each, and no field is filled in on the person's behalf.
// School, exam dates and past results are not asked for here -
// they live in Settings and in the Study view for anyone who
// wants them.
// ============================================================

const STEPS = ['Course', 'Target', 'Subjects']
const DEGREE_PICKS = DEGREES.filter((d) => d !== 'Other')
const TARGET_PICKS = ['7.5', '8.0', '8.5', '9.0', '9.5']
const DEFAULT_CREDITS = 3

// One subject per line. "DBMS 4" and "Operating Systems, 3 credits" both read
// as a name plus credits; a line with no digits in it at all is a plain list
// ("DBMS, OS, CN") and splits on its commas.
export function parseSubjectLines(text) {
  const out = []
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (!/\d/.test(line)) {
      for (const part of line.split(/[,;]/)) {
        const name = part.trim()
        if (name) out.push({ name, credits: DEFAULT_CREDITS })
      }
      continue
    }
    const m = line.match(/^(.*?)[\s,;:·-]*(\d{1,2})\s*(?:credits?|cr)?$/i)
    const name = (m ? m[1] : line).trim().replace(/[,;:·-]+$/, '').trim()
    const credits = m ? Number(m[2]) : DEFAULT_CREDITS
    if (!name) continue
    out.push({ name, credits: credits > 0 && credits <= 12 ? credits : DEFAULT_CREDITS })
  }
  return out.slice(0, 20)
}

export default function Setup({ initial, onFinish, onSkip }) {
  const [step, setStep] = useState(0)
  const [degree, setDegree] = useState(initial.profile.degree || '')
  const [semester, setSemester] = useState(SEMESTERS.includes(Number(initial.profile.semester)) ? Number(initial.profile.semester) : 1)
  const [target, setTarget] = useState(initial.profile.setupDone && initial.profile.targetValue ? String(initial.profile.targetValue) : '')
  const [subjectText, setSubjectText] = useState(() =>
    initial.subjects.map((s) => (s.credits ? `${s.name} ${s.credits}` : s.name)).join('\n')
  )

  const subjects = useMemo(() => parseSubjectLines(subjectText), [subjectText])
  const credits = subjects.reduce((a, s) => a + (Number(s.credits) || 0), 0)
  const targetNum = Number(target)
  const stepOk = useMemo(() => {
    if (step === 0) return Boolean(degree.trim())
    if (step === 1) return Number.isFinite(targetNum) && targetNum > 0 && targetNum <= 10
    return true
  }, [step, degree, targetNum])

  const finish = () => {
    if (!degree.trim()) return
    if (!(Number(target) > 0 && Number(target) <= 10)) return
    onFinish({
      profile: {
        ...initial.profile,
        level: 'college',
        schoolClass: '',
        board: '',
        degree: degree.trim(),
        semester,
        targetKind: 'cgpa',
        targetValue: Number(target),
        setupDone: true
      },
      subjects: subjects.map((s) => makeSubject({ name: s.name, credits: s.credits })),
      targetExam: { ...initial.targetExam, name: initial.targetExam.name || 'Semester exams' },
      // Past SGPAs already on file are left exactly as they are.
      results: initial.results
    })
  }

  const next = () => {
    if (!stepOk) return
    if (step < STEPS.length - 1) setStep(step + 1)
    else finish()
  }
  const back = () => (step > 0 ? setStep(step - 1) : null)

  return (
    <div className="setup-wrap">
      <div
        className="setup-panel"
        role="dialog"
        aria-label="Set up Qwerty"
        onKeyDown={(e) => {
          const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : ''
          if (e.key === 'Enter' && !e.shiftKey && tag !== 'textarea') {
            e.preventDefault()
            next()
          }
        }}
      >
        <div className="setup-head">
          <div>
            <div className="eyebrow">First run · Qwerty 3.0</div>
            <h1 className="setup-title">Three questions and you are in</h1>
            <p className="setup-help" style={{ marginTop: 6 }}>
              Qwerty is for college students for now. Your course, the CGPA you are aiming at, and the subjects you are
              taking. Every answer stays editable in Settings.
            </p>
            <p className="setup-help setup-skip-note">
              In a hurry? Skip for now starts Qwerty on college defaults - B.E. CSE, semester 5, CGPA target 9.00 - and
              every one of them stays editable in Settings.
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
              <div className="setup-q">What are you studying?</div>
              <div className="setup-fields">
                <label className="field">
                  <span>Degree</span>
                  <input
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    list="degree-list"
                    placeholder="B.E. CSE"
                    autoFocus
                  />
                  <datalist id="degree-list">
                    {DEGREES.map((d) => <option key={d} value={d} />)}
                  </datalist>
                </label>
              </div>
              <div className="chip-row">
                {DEGREE_PICKS.map((d) => (
                  <button key={d} className={'pick' + (degree === d ? ' is-active' : '')} onClick={() => setDegree(d)}>{d}</button>
                ))}
              </div>
              <div className="setup-q" style={{ fontSize: 12 }}>Semester</div>
              <div className="chip-row">
                {SEMESTERS.map((n) => (
                  <button key={n} className={'pick' + (semester === n ? ' is-active' : '')} onClick={() => setSemester(n)}>{n}</button>
                ))}
              </div>
              <p className="setup-note">Tap the usual answer or type your own degree. Press Enter to move on.</p>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <div className="setup-q">What CGPA are you aiming at?</div>
              <div className="setup-target">
                <input
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  inputMode="decimal"
                  aria-label="Target CGPA"
                  placeholder="9.0"
                  autoFocus
                />
                <span className="setup-help">CGPA, out of 10</span>
              </div>
              <div className="chip-row">
                {TARGET_PICKS.map((t) => (
                  <button key={t} className={'pick' + (target === t ? ' is-active' : '')} onClick={() => setTarget(t)}>{t}</button>
                ))}
              </div>
              <p className="setup-note">
                Qwerty works out the SGPA this semester needs to land on this CGPA, from the SGPAs you enter in Study.
              </p>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="setup-q">Which subjects are you taking?</div>
              <p className="setup-help">
                One per line. Add credits after the name if you want them - "DBMS 4" - otherwise they count as {DEFAULT_CREDITS}.
              </p>
              <textarea
                className="setup-bulk"
                value={subjectText}
                onChange={(e) => setSubjectText(e.target.value)}
                rows={5}
                spellCheck={false}
                placeholder={'DBMS 4\nOperating Systems 3\nComputer Networks 3\nMaths'}
              />
              <div className="setup-bulk-foot">
                <span className="setup-note">
                  {subjects.length ? `${subjects.length} subject${subjects.length === 1 ? '' : 's'} · ${credits} credits` : 'Nothing yet'}
                </span>
                <button className="ghost-btn sm" onClick={() => setSubjectText('')} disabled={!subjectText}>Clear</button>
              </div>
              {subjects.length ? (
                <div className="setup-chips">
                  {subjects.map((s, i) => (
                    <span className="setup-chip" key={`${s.name}-${i}`}>
                      {s.name}
                      <b>{s.credits}</b>
                    </span>
                  ))}
                </div>
              ) : null}
              <p className="setup-note">Optional. Leave it empty and add subjects from the dashboard whenever you like.</p>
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
