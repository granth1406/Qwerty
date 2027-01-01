import React, { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { EmptyState } from './TaskItem.jsx'
import { focusTotals, sortTasks } from '../lib/model.mjs'
import { GRADE_SCALE, subjectColor, suggestBlocks, streakDays } from '../lib/subjects.mjs'
import { SEMESTERS, historyAverage, marksAverage, planInsight, weaknessFactors } from '../lib/academics.mjs'
import { coursesBySemester } from '../lib/scorecard.mjs'
import { dayLabel, diffDays, fmtTime, monthName, todayKey, weekdayLong, fromKey } from '../lib/dates.mjs'

// Six panels in two rows. The page never scrolls; a panel that runs long
// scrolls inside itself, and its header stays put.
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
  onSetExamPeriod,
  onRemoveProject,
  onScan
}) {
  const [newProject, setNewProject] = useState('')
  const [examForm, setExamForm] = useState(null)
  const [periodForm, setPeriodForm] = useState(null)
  const today = todayKey(now)
  const clock = state.settings.clock
  const totals = focusTotals(state.sessions, today)
  const streak = streakDays(tasks, state.sessions, today)
  const insight = useMemo(() => planInsight(state), [state])
  const factors = useMemo(() => weaknessFactors(subjects, state.results), [subjects, state.results])
  const blocks = useMemo(() => suggestBlocks(subjects, tasks, today, 4, factors), [subjects, tasks, today, factors])
  const isSchool = state.profile.level === 'school'

  const examEntries = sortTasks(tasks.filter((t) => t.kind === 'exam')).map((t) => ({ ...t, days: diffDays(t.date, today) }))
  const exams = subjects
    .filter((s) => s.exam && !examEntries.some((t) => t.date === s.exam && String(t.subject || '').toLowerCase() === String(s.name || '').toLowerCase()))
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
      <section className="card study-strip">
        <div className="study-strip-l">
          {!isSchool ? (
            <div className="sem-bar">
              {SEMESTERS.map((n) => {
                const rec = state.curriculum[String(n)]
                const has = rec && rec.subjects && rec.subjects.length
                return (
                  <button
                    key={n}
                    className={'sem-key' + (state.profile.semester === n ? ' is-active' : '') + (has ? ' has-data' : '')}
                    onClick={() => onSetSemester(n)}
                    title={has ? `${rec.subjects.length} subjects` : 'Empty — add subjects when you get there'}
                  >
                    {n}
                  </button>
                )
              })}
            </div>
          ) : (
            <span className="card-note">Class {state.profile.schoolClass || '—'}</span>
          )}
          <span className="card-note">
            {shownSubjects} subjects · {shownCredits} cr · target {targetLabel}
            {req && req.have !== null ? ` · now at ${isSchool ? `${req.have.toFixed(1)}%` : req.have.toFixed(2)}` : ''}
          </span>
        </div>
        <div className="cell">
          <span className="cell-k">Focus today</span>
          <span className="cell-v">
            <b>{Math.round((totals.today / 60) * 10) / 10}h</b>
            <em>{Math.round((totals.week / 60) * 10) / 10}h / 7d</em>
          </span>
        </div>
        <div className="cell">
          <span className="cell-k">Due soon</span>
          <span className="cell-v">
            <b>{openAssignments.length}</b>
            <em>open</em>
          </span>
        </div>
        <div className="cell">
          <span className="cell-k">Streak</span>
          <span className="cell-v">
            <b>{streak}d</b>
            <em>{isSchool ? 'marks' : 'sgpa'}</em>
          </span>
        </div>
      </section>

      <div className="study-grid">
        <section className="card">
          <div className="card-head">
            <span className="card-title">Exams</span>
            <div>
              <span className="card-note">{examEntries.length + exams.length + (targetExam && targetExam.date ? 1 : 0)}</span>
              <button
                className="icon-btn xs"
                onClick={() => {
                  setPeriodForm(null)
                  setExamForm((f) => (f ? null : { name: '', date: today, time: '' }))
                }}
                aria-label="Add exam"
                title="Add one exam"
              >
                <Icon name="plus" size={11} />
              </button>
              <button
                className="icon-btn xs"
                onClick={() => {
                  setExamForm(null)
                  setPeriodForm((f) =>
                    f ? null : { name: (targetExam && targetExam.name) || 'Semester exams', date: (targetExam && targetExam.date) || today, endDate: (targetExam && targetExam.endDate) || '' }
                  )
                }}
                aria-label="Add exam period"
                title="Add an exam period (first and last date)"
              >
                <Icon name="calendar" size={11} />
              </button>
            </div>
          </div>

          {examForm ? (
            <form
              className="exam-add"
              onSubmit={(e) => {
                e.preventDefault()
                const name = examForm.name.trim() || 'Exam'
                onAddTask({
                  title: name,
                  date: /^\d{4}-\d{2}-\d{2}$/.test(examForm.date) ? examForm.date : today,
                  time: /^\d{2}:\d{2}$/.test(examForm.time) ? examForm.time : null,
                  duration: 120,
                  kind: 'exam',
                  category: 'College',
                  priority: 'high'
                })
                setExamForm(null)
              }}
            >
              <input
                value={examForm.name}
                onChange={(e) => setExamForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Exam name"
                aria-label="Exam name"
                autoFocus
              />
              <div className="exam-add-row">
                <input type="date" value={examForm.date} onChange={(e) => setExamForm((f) => ({ ...f, date: e.target.value }))} aria-label="Exam date" />
                <input type="time" value={examForm.time} onChange={(e) => setExamForm((f) => ({ ...f, time: e.target.value }))} aria-label="Exam time" />
                <button className="primary-btn sm" type="submit">
                  Add
                </button>
                <button className="ghost-btn sm" type="button" onClick={() => setExamForm(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {periodForm ? (
            <form
              className="exam-add"
              onSubmit={(e) => {
                e.preventDefault()
                if (!onSetExamPeriod) return
                const start = /^\d{4}-\d{2}-\d{2}$/.test(periodForm.date) ? periodForm.date : today
                const end = /^\d{4}-\d{2}-\d{2}$/.test(periodForm.endDate) ? periodForm.endDate : start
                onSetExamPeriod({ name: periodForm.name.trim() || 'Exams', date: start, endDate: end >= start ? end : start })
                setPeriodForm(null)
              }}
            >
              <input
                value={periodForm.name}
                onChange={(e) => setPeriodForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Exam period name"
                aria-label="Exam period name"
                autoFocus
              />
              <div className="exam-add-row">
                <input type="date" value={periodForm.date} onChange={(e) => setPeriodForm((f) => ({ ...f, date: e.target.value }))} aria-label="First exam date" />
                <input type="date" value={periodForm.endDate} onChange={(e) => setPeriodForm((f) => ({ ...f, endDate: e.target.value }))} aria-label="Last exam date" />
                <button className="primary-btn sm" type="submit">
                  Save
                </button>
                <button className="ghost-btn sm" type="button" onClick={() => setPeriodForm(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          <div className="exam-list">
            {examEntries.map((t) => (
              <button className="exam-line is-entry" key={t.id} onClick={() => onOpen(t)} title={`${t.title} · open`}>
                <span className={'exam-days' + (t.days < 0 ? ' is-past' : t.days <= 2 ? ' is-soon' : '')}>
                  {t.days < 0 ? '—' : t.days}
                </span>
                <span className="exam-name">
                  {t.title}
                  <span className="exam-when" style={{ display: 'block' }}>
                    {fromKey(t.date).getDate()} {monthName(t.date)}
                    {t.time ? ` · ${fmtTime(t.time, clock)}` : ' · time not set'}
                    {t.subject ? ` · ${t.subject}` : ''}
                  </span>
                </span>
                <span className="exam-when">{t.days < 0 ? 'done' : t.days === 0 ? 'today' : 'days'}</span>
              </button>
            ))}

            {targetExam && targetExam.date ? (
              <button
                className="exam-line is-period"
                onClick={() => {
                  setExamForm(null)
                  setPeriodForm({ name: targetExam.name || '', date: targetExam.date, endDate: targetExam.endDate || '' })
                }}
                title="Edit the exam period"
              >
                <span className={'exam-days' + (examPast ? ' is-past' : examDays !== null && examDays <= 2 ? ' is-soon' : '')}>
                  {examPast ? '—' : examRunning ? examEndDays : examDays}
                </span>
                <span className="exam-name">
                  {targetExam.name || 'Target exam'}
                  <span className="exam-when" style={{ display: 'block' }}>
                    {fromKey(targetExam.date).getDate()} {monthName(targetExam.date)}
                    {targetExam.endDate && targetExam.endDate !== targetExam.date
                      ? ` – ${fromKey(targetExam.endDate).getDate()} ${monthName(targetExam.endDate)}`
                      : ''}
                  </span>
                </span>
                <span className="exam-when">{examPast ? 'done' : examRunning ? 'running' : 'days'}</span>
              </button>
            ) : null}

            {exams.map((s) => (
              <button className="exam-line" key={s.id} onClick={() => onFocus(s)} title={`Focus on ${s.name}`}>
                <span className={'exam-days' + (s.days < 0 ? ' is-past' : s.days <= 2 ? ' is-soon' : '')}>
                  {s.days < 0 ? '—' : s.days}
                </span>
                <span className="exam-name">
                  {s.name}
                  <span className="exam-when" style={{ display: 'block' }}>
                    {fromKey(s.exam).getDate()} {monthName(s.exam)}
                    {s.examTime ? ` · ${fmtTime(s.examTime, clock)}` : ''} · {s.credits} cr
                  </span>
                </span>
                <span className="exam-when">{s.days < 0 ? 'done' : s.days === 0 ? 'today' : 'days'}</span>
              </button>
            ))}

            {!examEntries.length && !exams.length && !(targetExam && targetExam.date) ? (
              <EmptyState
                icon="calendar"
                title="No exams yet"
                body="Add each exam on its own: name, date and time. It shows on the day, week and month views."
                action={
                  <button className="ghost-btn sm" onClick={() => setExamForm({ name: '', date: today, time: '' })}>
                    Add an exam
                  </button>
                }
              />
            ) : null}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">{isSchool ? 'What you need' : 'What this semester needs'}</span>
            <span className="card-note">arithmetic</span>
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
                {req.reachable ? ' This one semester can still close the gap.' : ' One exam cannot close this gap on its own.'}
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

          <div className="plan">
            <div className="card-head">
              <span className="card-title">Study blocks</span>
              <span className="card-note">credits · days left · weak spots</span>
            </div>
            {blocks.length === 0 ? (
              <p className="empty-line">Add exam dates to get a plan.</p>
            ) : (
              <div className="block-list">
                {blocks.slice(0, 2).map((b, i) => (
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
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Subjects</span>
            <div>
              <span className="card-note">
                {shownSubjects} · {shownCredits} cr
              </span>
              <button className="icon-btn xs" onClick={onAddSubject} aria-label="Add subject">
                <Icon name="plus" size={11} />
              </button>
            </div>
          </div>
          <div className="subj-table">
            {subjects.length === 0 && scannedForSem.length ? (
              <>
                <p className="scanned-note">
                  Read from your scorecard. These are past results for semester {state.profile.semester}, not the subjects you are
                  taking now, so they do not feed the study plan.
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
              <EmptyState
                icon="list"
                title="No subjects yet"
                body="Add the subjects you are taking. Credits weight the study plan."
                action={
                  <button className="ghost-btn sm" onClick={onAddSubject}>
                    Add a subject
                  </button>
                }
              />
            ) : null}
            {subjects.map((s) => {
              const minutes = totals.bySubject[s.name] || 0
              return (
                <div key={s.id} className="subj-row">
                  <span className="subj-dot" style={{ background: subjectColor(s) }} />
                  <div className="subj-main">
                    <div className="subj-name">{s.name}</div>
                    <div className="subj-full">
                      {s.code ? `${s.code} · ` : ''}
                      {s.full}
                    </div>
                  </div>
                  <span className="subj-credits mono">{s.credits} cr</span>
                  <span className={'subj-exam' + (s.exam && diffDays(s.exam, today) <= 2 && diffDays(s.exam, today) >= 0 ? ' is-soon' : '')}>
                    {s.status === 'graded' ? `grade ${s.grade || '—'}` : s.exam ? dayLabel(s.exam, today) : s.status === 'optional' ? 'optional' : 'date not set'}
                  </span>
                  <span className="subj-focus mono">{minutes ? `${minutes}m` : '—'}</span>
                  <div className="subj-tools">
                    <button className="icon-btn xs" onClick={() => onEditSubject(s)} aria-label={`Edit ${s.name}`}>
                      <Icon name="list" size={11} />
                    </button>
                    <button className="icon-btn xs" onClick={() => onDeleteSubject(s)} aria-label={`Delete ${s.name}`}>
                      <Icon name="trash" size={11} />
                    </button>
                  </div>
                  <button className="icon-btn xs" onClick={() => onFocus(s)} aria-label={`Focus on ${s.name}`}>
                    <Icon name="clock" size={11} />
                  </button>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <span className="card-title">Deadlines &amp; classes</span>
            <button
              className="icon-btn xs"
              onClick={() => onAddTask({ title: 'New assignment', date: today, time: '23:00', category: 'College', kind: 'assignment', priority: 'high' })}
              aria-label="Add assignment"
            >
              <Icon name="plus" size={11} />
            </button>
          </div>
          {openAssignments.length === 0 ? (
            <p className="empty-line">Nothing due. Tasks with a subject show up here.</p>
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

          <div className="card-head" style={{ marginTop: 8 }}>
            <span className="card-title">Classes</span>
            <button
              className="icon-btn xs"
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
              aria-label="Add class"
            >
              <Icon name="plus" size={11} />
            </button>
          </div>
          {classes.length === 0 ? (
            <p className="empty-line">Add a class once and it repeats weekly.</p>
          ) : (
            <div className="deadline-list">
              {classes.slice(0, 6).map((t) => (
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
            <span className="card-title">Projects &amp; results</span>
            {onScan ? (
              <button className="link-btn" onClick={onScan} title="Read a scorecard photo">
                Scan a scorecard
              </button>
            ) : null}
          </div>

          <div className="proj-list">
            {projects.length === 0 ? <p className="empty-line">No projects yet. Focus time lands on them.</p> : null}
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
                    <Icon name="clock" size={11} />
                  </button>
                  <button className="icon-btn xs" aria-label={`Remove ${p}`} onClick={() => onRemoveProject(p)}>
                    <Icon name="close" size={10} />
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
              <Icon name="plus" size={11} />
            </button>
          </form>

          <div className="stat-rows" style={{ marginTop: 6 }}>
            {isSchool
              ? (marks ? marks.rows : []).map((r) => (
                  <div key={r.name} className="stat-row">
                    <span>{r.name}</span>
                    <span className="mono">
                      {r.marks}/{r.outOf} · {r.pct}%
                    </span>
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
            <div className="stat-row">
              <span>Target</span>
              <span className="mono">{isSchool ? `${Number(state.profile.targetValue).toFixed(0)}%` : Number(state.profile.targetValue).toFixed(2)}</span>
            </div>
            {!isSchool ? (
              <div className="stat-row">
                <span>Scale</span>
                <span className="mono dim">{GRADE_SCALE}</span>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  )
}
