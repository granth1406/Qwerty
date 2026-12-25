import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { EmptyState } from './TaskItem.jsx'
import { focusTotals, sortTasks } from '../lib/model.mjs'
import { GRADE_SCALE, subjectColor, suggestBlocks, streakDays } from '../lib/subjects.mjs'
import { SEMESTERS, historyAverage, marksAverage, planInsight, semesterLabel, weaknessFactors } from '../lib/academics.mjs'
import { coursesBySemester } from '../lib/scorecard.mjs'
import { dayLabel, diffDays, fmtTime, monthName, todayKey, weekdayLong, fromKey } from '../lib/dates.mjs'

export default function StudyView({
  state,
  tasks,
  now,
  onOpen,
  onAddTask,
  onFocus,
  onAddBlock,
  subjects,
  onSetSemester,
  onAddSubject,
  onEditSubject,
  onDeleteSubject,
  projects = [],
  onAddProject,
  onRemoveProject,
  onScan
}) {
  const [newProject, setNewProject] = useState('')
  const today = todayKey(now)
  const clock = state.settings.clock
  const totals = focusTotals(state.sessions, today)
  const streak = streakDays(tasks, state.sessions, today)
  const insight = useMemo(() => planInsight(state), [state])
  const factors = useMemo(() => weaknessFactors(subjects, state.results), [subjects, state.results])
  const blocks = useMemo(() => suggestBlocks(subjects, tasks, today, 4, factors), [subjects, tasks, today, factors])
  const isSchool = state.profile.level === 'school'

  const exams = subjects
    .filter((s) => s.exam)
    .sort((a, b) => (a.exam < b.exam ? -1 : 1))
    .map((s) => ({ ...s, days: diffDays(s.exam, today) }))

  const openAssignments = sortTasks(
    tasks.filter((t) => (t.kind === 'assignment' || t.subject) && !t.done && t.date >= today)
  ).slice(0, 8)

  const classes = tasks.filter((t) => t.kind === 'class')
  const creditsTotal = subjects.reduce((a, s) => a + (Number(s.credits) || 0), 0)
  const req = insight.required
  const history = historyAverage(state.results)
  const marks = marksAverage(state.results)
  const targetExam = state.targetExam
  const examDays = targetExam && targetExam.date ? diffDays(targetExam.date, today) : null
  // A dated exam range that started but has not ended is running, not finished.
  const examEndDays = targetExam && targetExam.endDate ? diffDays(targetExam.endDate, today) : null
  const examRunning = examDays !== null && examDays < 0 && examEndDays !== null && examEndDays >= 0
  const examPast = examDays !== null && examDays < 0 && !examRunning
  const targetLabel = isSchool ? `${Number(state.profile.targetValue).toFixed(0)}%` : Number(state.profile.targetValue).toFixed(2)

  // Subjects read off a scanned scorecard for the semester on screen. They are
  // past results, not the list of subjects being taken, so they are shown but
  // never mixed into the study plan.
  const scannedForSem = useMemo(() => {
    const found = coursesBySemester(state.results.courses).find(([sem]) => Number(sem) === Number(state.profile.semester))
    return found ? found[1] : []
  }, [state.results.courses, state.profile.semester])
  const scannedCredits = scannedForSem.reduce((a, c) => a + (Number(c.credits) || 0), 0)
  const shownSubjects = subjects.length ? subjects.length : scannedForSem.length
  const shownCredits = subjects.length ? creditsTotal : scannedCredits

  return (
    <div className="view study-view">
      <header className="page-head">
        <div>
          <div className="eyebrow">{isSchool ? `Class ${state.profile.schoolClass} · ${state.profile.board}` : state.profile.degree}</div>
          <h1 className="page-title">{isSchool ? 'This term' : `Semester ${state.profile.semester}`}</h1>
          <p className="lede">
            {shownSubjects} subject{shownSubjects === 1 ? '' : 's'} <span className="dot-sep">·</span> {shownCredits} credits
            <span className="dot-sep">·</span> target {targetLabel}
            {req && req.have !== null ? <> <span className="dot-sep">·</span> now at {isSchool ? `${req.have.toFixed(1)}%` : req.have.toFixed(2)}</> : null}
            <span className="dot-sep">·</span> {streak} day streak
          </p>
        </div>
        <div className="head-stats">
          <div className="head-stat">
            <span className="hs-v mono">{Math.round((totals.today / 60) * 10) / 10}h</span>
            <span className="hs-k">focus today</span>
          </div>
          <div className="head-stat">
            <span className="hs-v mono">{Math.round((totals.week / 60) * 10) / 10}h</span>
            <span className="hs-k">last 7 days</span>
          </div>
          <div className="head-stat">
            <span className="hs-v mono">{openAssignments.length}</span>
            <span className="hs-k">due soon</span>
          </div>
        </div>
      </header>

      {!isSchool ? (
        <div className="sem-bar">
          <span className="sem-bar-label">Semester</span>
          {SEMESTERS.map((n) => {
            const rec = state.curriculum[String(n)]
            const has = rec && rec.subjects && rec.subjects.length
            return (
              <button
                key={n}
                className={'sem-key' + (state.profile.semester === n ? ' is-active' : '') + (has ? ' has-data' : '')}
                onClick={() => onSetSemester(n)}
                title={has ? `${rec.subjects.length} subjects` : 'Empty - add subjects when you get there'}
              >
                {n}
              </button>
            )
          })}
        </div>
      ) : null}

      <section className="exam-cards">
        {targetExam && targetExam.date ? (
          <div className={'exam-card' + (examDays !== null && examDays <= 2 && examDays >= 0 ? ' is-soon' : '') + (examPast ? ' is-past' : ' is-next')}>
            <div className="exam-card-top">
              <span className="cat">
                <i style={{ background: 'var(--accent)' }} />
                {targetExam.name || 'Target exam'}
              </span>
              <span className="exam-credits mono">{targetExam.type}</span>
            </div>
            <div className={'exam-big' + (examPast ? ' is-word' : '')}>
              {examDays === null ? '—' : examPast ? 'done' : examRunning ? examEndDays : examDays === 0 ? 'today' : examDays}
            </div>
            <div className="exam-sub">
              {examPast
                ? 'finished'
                : examRunning
                  ? examEndDays === 0
                    ? 'last day'
                    : examDays === 0
                      ? 'under way'
                      : 'days left of exams'
                  : examDays === 0
                    ? 'starts today'
                    : examDays === 1
                      ? 'day to go'
                      : 'days to go'}
            </div>
            <div className="exam-when">
              {fromKey(targetExam.date).getDate()} {monthName(targetExam.date)}
              {targetExam.endDate && targetExam.endDate !== targetExam.date ? ` – ${fromKey(targetExam.endDate).getDate()} ${monthName(targetExam.endDate)}` : ''}
            </div>
          </div>
        ) : null}

        {exams.map((s) => (
          <div key={s.id} className={'exam-card' + (s.days < 0 ? ' is-past' : '') + (s.days >= 0 && s.days <= 2 ? ' is-soon' : '')}>
            <div className="exam-card-top">
              <span className="cat">
                <i style={{ background: subjectColor(s) }} />
                {s.name}
              </span>
              <span className="exam-credits mono">{s.credits} cr</span>
            </div>
            <div className={'exam-big' + (s.days < 0 ? ' is-word' : '')}>
              {s.days < 0 ? 'done' : s.days === 0 ? 'today' : s.days}
            </div>
            <div className="exam-sub">{s.days < 0 ? 'finished' : s.days === 0 ? 'exam today' : s.days === 1 ? 'day to go' : 'days to go'}</div>
            <div className="exam-when">
              {fromKey(s.exam).getDate()} {monthName(s.exam)}
              {s.examTime ? ` · ${fmtTime(s.examTime, clock)}` : ' · time not set'}
            </div>
            <div className="exam-actions">
              <button className="ghost-btn sm" onClick={() => onFocus(s)}>
                <Icon name="clock" size={12} /> Study
              </button>
              <button
                className="ghost-btn sm"
                onClick={() =>
                  onAddTask({ title: `${s.name} revision`, date: s.exam, time: '09:00', category: 'Study', subject: s.name, kind: 'study', priority: 'high', duration: 90 })
                }
              >
                <Icon name="plus" size={12} /> Block
              </button>
            </div>
          </div>
        ))}
        {!exams.length && !(targetExam && targetExam.date) ? (
          <EmptyState icon="calendar" title="No exam dates yet" body="Add a date to a subject, or set the exam you are preparing for in Settings." />
        ) : null}
      </section>

      <div className="study-grid">
        <section className="card">
          <div className="card-head">
            <span className="card-title">{isSchool ? 'What you need' : 'What this semester needs'}</span>
            <span className="card-sub">arithmetic, not a prediction</span>
          </div>
          {req ? (
            <div className="insight">
              <div className="insight-num">
                <b>{isSchool ? `${req.needed.toFixed(1)}%` : req.needed.toFixed(2)}</b>
                <span>{isSchool ? 'average across your next exam' : 'SGPA needed this semester'}</span>
              </div>
              <div className="insight-line">
                You are at <b>{isSchool ? `${req.have.toFixed(1)}%` : req.have.toFixed(2)}</b> over {req.count}{' '}
                {isSchool ? `subject${req.count === 1 ? '' : 's'}` : `semester${req.count === 1 ? '' : 's'}`}, target <b>{targetLabel}</b>.
                {req.reachable ? ' This one semester can still close the gap.' : ' One exam cannot close this gap on its own - the target needs more than one term.'}
              </div>
              {insight.weakest ? (
                <div className="insight-line">
                  Weakest: <b>{insight.weakest.name}</b> at {insight.weakest.pct}%. Study blocks give it more time than the rest.
                </div>
              ) : null}
              <div className="insight-line dim">
                {isSchool
                  ? 'Based on the marks you entered. Nothing here is estimated.'
                  : `Credit-weighted across the SGPAs you entered, assuming ${req.thisCredits} credits this semester.`}
              </div>
            </div>
          ) : (
            <div className="insight">
              <div className="insight-line">
                Add your past {isSchool ? 'marks' : 'SGPAs'} in Settings and this answers the question directly: what do I need to
                finish at {targetLabel}.
              </div>
              <div className="insight-line dim">Until then, study blocks are weighted by credits and days left.</div>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Suggested study blocks</span>
            <span className="card-sub">credits, days left, weak spots</span>
          </div>
          {blocks.length === 0 ? (
            <EmptyState icon="spark" title="Nothing to schedule" body="Add exam dates to get a plan." />
          ) : (
            <div className="block-list">
              {blocks.map((b, i) => (
                <div key={i} className="block-row">
                  <div className="block-when">
                    <span className="mono">{fmtTime(b.time, clock)}</span>
                    <span className="dim">{dayLabel(b.date, today)}</span>
                  </div>
                  <div className="block-main">
                    <div className="block-title">
                      {b.subject} · {b.minutes}m
                    </div>
                    <div className="block-reason">{b.reason}</div>
                  </div>
                  <button className="ghost-btn sm" onClick={() => onAddBlock(b)}>
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Subjects</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="card-sub">{shownSubjects} · {shownCredits} cr</span>
              <button className="ghost-btn sm" onClick={onAddSubject}>
                <Icon name="plus" size={12} /> Add
              </button>
            </div>
          </div>
          <div className="subj-table">
            {subjects.length === 0 && scannedForSem.length ? (
              <>
                <p className="scanned-note">
                  Read from your scorecard. These are past results for semester {state.profile.semester}, not the
                  subjects you are taking now, so they do not feed the study plan.
                </p>
                {scannedForSem.map((c, i) => (
                  <div className="subj-row" key={`${c.code || c.name}-${i}`}>
                    <span className="subj-dot" style={{ background: subjectColor(c.name) }} />
                    <div className="subj-main">
                      <div className="subj-name">{c.name}</div>
                      <div className="subj-meta mono">
                        {c.code || 'no code'} · {c.credits != null ? `${c.credits} cr` : 'no credits'}
                      </div>
                    </div>
                    <span className="subj-grade mono">{c.grade || '—'}</span>
                  </div>
                ))}
              </>
            ) : null}
            {subjects.length === 0 && !scannedForSem.length ? (
              <EmptyState icon="list" title="No subjects yet" body="Add the subjects you are taking. Credits weight the study plan." action={<button className="ghost-btn sm" onClick={onAddSubject}>Add a subject</button>} />
            ) : null}
            {subjects.map((s) => {
              const minutes = totals.bySubject[s.name] || 0
              return (
                <div key={s.id} className="subj-row">
                  <span className="subj-dot" style={{ background: subjectColor(s) }} />
                  <div className="subj-main">
                    <div className="subj-name">{s.name}</div>
                    <div className="subj-full">{s.code ? `${s.code} · ` : ''}{s.full}</div>
                  </div>
                  <span className="subj-credits mono">{s.credits} cr</span>
                  <span className={'subj-exam' + (s.exam && diffDays(s.exam, today) <= 2 && diffDays(s.exam, today) >= 0 ? ' is-soon' : '')}>
                    {s.status === 'graded' ? `grade ${s.grade || '—'}` : s.exam ? dayLabel(s.exam, today) : s.status === 'optional' ? 'optional' : 'date not set'}
                  </span>
                  <span className="subj-focus mono">{minutes ? `${minutes}m` : '—'}</span>
                  <div className="subj-tools">
                    <button className="icon-btn xs" onClick={() => onEditSubject(s)} aria-label={`Edit ${s.name}`}>
                      <Icon name="list" size={12} />
                    </button>
                    <button className="icon-btn xs" onClick={() => onDeleteSubject(s)} aria-label={`Delete ${s.name}`}>
                      <Icon name="trash" size={12} />
                    </button>
                  </div>
                  <button className="icon-btn xs" onClick={() => onFocus(s)} aria-label={`Focus on ${s.name}`}>
                    <Icon name="clock" size={13} />
                  </button>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Deadlines & assignments</span>
            <button
              className="ghost-btn sm"
              onClick={() => onAddTask({ title: 'New assignment', date: today, time: '23:00', category: 'College', kind: 'assignment', priority: 'high' })}
            >
              <Icon name="plus" size={12} /> Add
            </button>
          </div>
          {openAssignments.length === 0 ? (
            <EmptyState icon="flag" title="Nothing due" body="Tasks with a subject show up here." />
          ) : (
            <div className="deadline-list">
              {openAssignments.map((t) => {
                const days = diffDays(t.date, today)
                return (
                  <div key={t.id} className="deadline-row" onClick={() => onOpen(t)}>
                    <div className="deadline-main">
                      <div className="deadline-title">{t.title}</div>
                      <div className="deadline-meta">
                        <span className="cat">
                          <i style={{ background: 'var(--line-3)' }} />
                          {t.subject || t.category}
                        </span>
                        {t.time ? <span className="mono dim">{fmtTime(t.time, clock)}</span> : null}
                      </div>
                    </div>
                    <span className={'deadline-when' + (days <= 1 ? ' is-soon' : '')}>{days === 0 ? 'today' : days === 1 ? 'tomorrow' : `${days}d`}</span>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Classes</span>
            <button
              className="ghost-btn sm"
              onClick={() =>
                onAddTask({
                  title: 'Class',
                  date: today,
                  time: '09:00',
                  category: 'College',
                  kind: 'class',
                  duration: 60,
                  recurrence: { freq: 'weekly', interval: 1, weekday: fromKey(today).getDay() }
                })
              }
            >
              <Icon name="plus" size={12} /> Add class
            </button>
          </div>
          {classes.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="No timetable yet"
              body="Add a class once and it repeats weekly. Nothing about your timetable is assumed."
            />
          ) : (
            <div className="deadline-list">
              {classes.map((t) => (
                <div key={t.id} className="deadline-row" onClick={() => onOpen(t)}>
                  <div className="deadline-main">
                    <div className="deadline-title">{t.title}</div>
                    <div className="deadline-meta">
                      <span className="cat">
                        <i style={{ background: 'var(--line-3)' }} />
                        {t.subject || t.category}
                      </span>
                      <span className="dim">
                        {weekdayLong(t.date)} {fmtTime(t.time, clock)}
                      </span>
                    </div>
                  </div>
                  <span className="deadline-when">weekly</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Projects</span>
            <span className="card-sub">time logged this week</span>
          </div>
          <div className="proj-list">
            {projects.length === 0 ? (
              <EmptyState icon="grid" title="No projects yet" body="Add the things you build or write, and focus time lands on them." />
            ) : null}
            {projects.map((p) => {
              const minutes = totals.byProject[p] || 0
              return (
                <div key={p} className="proj-row">
                  <div className="proj-name">{p}</div>
                  <div className="proj-bar">
                    <span style={{ width: `${Math.min(100, (minutes / 300) * 100)}%` }} />
                  </div>
                  <span className="proj-min mono">{minutes ? `${minutes}m` : '—'}</span>
                  <button className="icon-btn xs" aria-label={`Focus on ${p}`} onClick={() => onFocus({ name: p, project: true })}>
                    <Icon name="clock" size={13} />
                  </button>
                  <button className="icon-btn xs" aria-label={`Remove ${p}`} onClick={() => onRemoveProject(p)}>
                    <Icon name="close" size={11} />
                  </button>
                </div>
              )
            })}
          </div>
          <form
            className="routine-add"
            onSubmit={(e) => {
              e.preventDefault()
              if (!newProject.trim()) return
              onAddProject(newProject.trim())
              setNewProject('')
            }}
          >
            <input value={newProject} onChange={(e) => setNewProject(e.target.value)} placeholder="Add a project" aria-label="Add a project" />
            <button className="icon-btn xs" type="submit" aria-label="Add project">
              <Icon name="plus" size={12} />
            </button>
          </form>
          {projects.length ? (
            <button
              className="ghost-btn wide"
              onClick={() =>
                onAddTask({ title: 'Project work slot', date: today, time: '19:00', category: 'Code', project: projects[0], duration: 90, priority: 'medium' })
              }
            >
              <Icon name="plus" size={12} /> Add a work slot
            </button>
          ) : null}
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <span className="card-title">Results on file</span>
              <span className="card-sub">{isSchool ? 'marks' : 'SGPA, with the subjects behind them'}</span>
            </div>
            {onScan ? (
              <button className="ghost-btn sm" onClick={onScan} title="Read a scorecard photo">
                <Icon name="grid" size={12} /> Scan a scorecard
              </button>
            ) : null}
          </div>
          <div className="stat-rows">
            {isSchool
              ? (marks ? marks.rows : []).map((r) => (
                  <div key={r.name} className="stat-row">
                    <span>{r.name}</span>
                    <span className="mono">{r.marks}/{r.outOf} · {r.pct}%</span>
                  </div>
                ))
              : (state.results.semesters || []).map((r) => {
                  const mine = coursesBySemester(state.results.courses).find(([sem]) => Number(sem) === Number(r.sem))
                  return (
                    <div key={r.label}>
                      <div className="stat-row">
                        <span>{r.label}</span>
                        <span className="mono">{Number(r.sgpa).toFixed(2)}</span>
                      </div>
                      {mine && mine[1].length ? (
                        <div className="course-list">
                          {mine[1].map((c, i) => (
                            <div className="course-row" key={`${c.code || c.name}-${i}`}>
                              <span className="course-code mono">{c.code || '—'}</span>
                              <span className="course-name">{c.name}</span>
                              <span className="course-credit mono">{c.credits != null ? c.credits.toFixed(2) : '—'}</span>
                              <span className="course-grade mono">{c.grade || '—'}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
            {!isSchool && history ? (
              <div className="stat-row">
                <span>Average so far</span>
                <span className="mono">{history.average.toFixed(2)}</span>
              </div>
            ) : null}
            {!isSchool ? (
              <div className="stat-row">
                <span>Target</span>
                <span className="mono">{Number(state.profile.targetValue).toFixed(2)}</span>
              </div>
            ) : null}
            {isSchool ? (
              <div className="stat-row">
                <span>Target</span>
                <span className="mono">{Number(state.profile.targetValue).toFixed(0)}%</span>
              </div>
            ) : null}
            {!isSchool ? (
              <div className="stat-row">
                <span>Scale</span>
                <span className="mono dim">{GRADE_SCALE}</span>
              </div>
            ) : null}
          </div>
          <div className="insight-line dim" style={{ marginTop: 8 }}>
            {isSchool
              ? 'Enter marks per subject in Settings, or import a data file.'
              : 'Enter SGPAs per semester in Settings, scan a scorecard, or import a data file. Nothing is assumed.'}
          </div>
        </section>
      </div>
    </div>
  )
}
