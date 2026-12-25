import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import TopBar from './components/TopBar.jsx'
import Dashboard from './components/Dashboard.jsx'
import DayView from './components/DayView.jsx'
import WeekView from './components/WeekView.jsx'
import MonthView from './components/MonthView.jsx'
import StudyView from './components/StudyView.jsx'
import AllTasks from './components/AllTasks.jsx'
import TaskDrawer from './components/TaskDrawer.jsx'
import FocusTimer from './components/FocusTimer.jsx'
import Settings from './components/Settings.jsx'
import Keys from './components/Keys.jsx'
import Toast from './components/Toast.jsx'
import ThemeGallery from './components/ThemeGallery.jsx'
import Setup from './components/Setup.jsx'
import SubjectDrawer from './components/SubjectDrawer.jsx'
import ImportDialog from './components/ImportDialog.jsx'
import ScanDialog from './components/ScanDialog.jsx'
import { appInfo, exportData, hasBridge, importData, loadData, notify, revealData, saveData, win } from './lib/api.mjs'
import { defaultState, focusTotals, makeTask, nextOccurrence, normalizeState, sortTasks, uid } from './lib/model.mjs'
import { describeImport, looksLikeData, summarizeState } from './lib/transfer.mjs'
import { addDays, addMonths, dayLabel, fmtTime, fromKey, isoWeek, longDate, monthName, todayKey, weekDays } from './lib/dates.mjs'
import { parseQuickAdd } from './lib/parse.mjs'
import { makeSubject, streakDays, subjectColor } from './lib/subjects.mjs'
import { DEFAULT_THEME as DEFAULT_THEME_ID, THEMES as THEME_LIST, applyTheme, nextThemeId, themeById } from './lib/themes.mjs'
import { normalizeResults, skippedProfile, subjectsOf } from './lib/academics.mjs'
import { mergeScanResults } from './lib/scorecard.mjs'

const HASH_VIEWS = { '#/overview': 'overview', '#/week': 'week', '#/month': 'month', '#/study': 'study', '#/tasks': 'tasks', '#/day': 'day' }

export default function App() {
  const [state, setState] = useState(null)
  const [info, setInfo] = useState(null)
  const [view, setView] = useState(() => HASH_VIEWS[window.location.hash] || 'overview')
  const [cursor, setCursor] = useState(() => todayKey())
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ status: 'open', category: 'all', priority: 'all' })
  const [drawer, setDrawer] = useState(null)
  const [focus, setFocus] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const [showThemes, setShowThemes] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [subjectEdit, setSubjectEdit] = useState(null)
  const [showKeys, setShowKeys] = useState(false)
  const [isMax, setIsMax] = useState(false)
  const [toast, setToast] = useState(null)
  const [pendingImport, setPendingImport] = useState(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [sel, setSel] = useState(null)
  const [now, setNow] = useState(() => new Date())

  const addRef = useRef(null)
  const searchRef = useRef(null)
  const stateRef = useRef(null)
  const loadedRef = useRef(false)
  const saveTimer = useRef(null)

  /* ---------- load once ---------- */
  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    ;(async () => {
      const res = await loadData()
      let next
      if (res && res.ok && res.data) {
        next = normalizeState(res.data)
      } else {
        // Nothing is pre-filled. A fresh install is an empty app, and setup is
        // the only thing that puts anything in it.
        next = defaultState()
        await saveData(next)
      }
      stateRef.current = next
      setState(next)
      const i = await appInfo().catch(() => null)
      if (i) setInfo(i)
    })()
  }, [])

  useEffect(() => {
    stateRef.current = state
  }, [state])

  /* ---------- theme ---------- */
  const themeId = (state && state.settings && state.settings.theme) || DEFAULT_THEME_ID
  useEffect(() => {
    applyTheme(themeId)
    if (hasBridge && window.qwerty.setWindowBg) {
      const t = themeById(themeId)
      window.qwerty.setWindowBg(t.tokens['bg'])
    }
  }, [themeId])

  const setTheme = useCallback((id) => {
    setState((s) => (s ? { ...s, settings: { ...s.settings, theme: id } } : s))
    const t = themeById(id)
    setToast({ message: `${t.name} theme` })
  }, [])

  const cycleTheme = useCallback(() => {
    setState((s) => {
      if (!s) return s
      const next = nextThemeId(s.settings.theme, 1)
      setToast({ message: `${themeById(next).name} theme` })
      return { ...s, settings: { ...s.settings, theme: next } }
    })
  }, [])

  /* ---------- subjects ---------- */
  const subjects = state ? subjectsOf(state) : []

  const patchSemester = useCallback((n, fn) => {
    setState((s) => {
      if (!s) return s
      const key = String(n)
      const rec = s.curriculum[key] || { subjects: [], sgpa: null }
      return { ...s, curriculum: { ...s.curriculum, [key]: { ...rec, subjects: fn(rec.subjects || []) } } }
    })
  }, [])

  const saveSubject = useCallback(
    (payload, id) => {
      setState((s) => {
        if (!s) return s
        const key = String(s.profile.semester)
        const rec = s.curriculum[key] || { subjects: [], sgpa: null }
        const list = rec.subjects || []
        const next = id
          ? list.map((x) => (x.id === id ? { ...x, ...payload, color: x.color || subjectColor(x) } : x))
          : [...list, makeSubject(payload)]
        return { ...s, curriculum: { ...s.curriculum, [key]: { ...rec, subjects: next } } }
      })
      setToast({ message: id ? 'Subject saved' : `Added “${payload.name}”` })
      setSubjectEdit(null)
    },
    []
  )

  const deleteSubject = useCallback((subject) => {
    setState((s) => {
      if (!s) return s
      const key = String(s.profile.semester)
      const rec = s.curriculum[key] || { subjects: [] }
      const removed = (rec.subjects || []).find((x) => x.id === subject.id)
      if (!removed) return s
      const next = { ...s, curriculum: { ...s.curriculum, [key]: { ...rec, subjects: rec.subjects.filter((x) => x.id !== subject.id) } } }
      setToast({
        message: `Deleted “${removed.name}”`,
        action: { label: 'Undo', onClick: () => setState((cur) => (cur ? { ...cur, curriculum: { ...cur.curriculum, [key]: { ...rec, subjects: [...(rec.subjects || []), removed] } } } : cur)) }
      })
      return next
    })
    setSubjectEdit(null)
  }, [])

  const setSemester = useCallback((n) => {
    setState((s) => (s ? { ...s, profile: { ...s.profile, semester: n } } : s))
  }, [])

  /* ---------- persist ---------- */
  useEffect(() => {
    if (!state) return
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      saveData(state)
    }, 220)
    return () => clearTimeout(saveTimer.current)
  }, [state])

  /* ---------- clock ---------- */
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])

  /* ---------- window state ---------- */
  useEffect(() => {
    if (!hasBridge) return
    const off = window.qwerty.onMaximized(setIsMax)
    // The event is the primary signal, but a window that is maximised by the
    // system (double-clicking the drag bar, Win+Up, snapping) only reliably
    // resizes - so the icon also follows a size change and asks for the truth.
    const sync = () => {
      win.isMaximized().then((v) => { if (typeof v === 'boolean') setIsMax(v) }).catch(() => {})
    }
    sync()
    window.addEventListener('resize', sync)
    return () => { off(); window.removeEventListener('resize', sync) }
  }, [])

  const loaded = Boolean(state)

  /* ---------- reminders ---------- */
  useEffect(() => {
    if (!loaded) return
    const check = async () => {
      const s = stateRef.current
      if (!s) return
      const nowMs = Date.now()
      const fired = new Set(s.fired)
      const hits = []
      for (const t of s.tasks) {
        if (t.done || !t.time || !t.date) continue
        const remind = t.remind === null || t.remind === undefined ? s.settings.defaultRemind : t.remind
        if (!remind) continue
        const at = new Date(`${t.date}T${t.time}:00`).getTime() - remind * 60000
        if (!Number.isFinite(at)) continue
        const key = `${t.id}@${t.date}T${t.time}`
        if (nowMs >= at && nowMs <= at + 30 * 60000 && !fired.has(key)) hits.push({ t, key, remind })
      }
      if (!hits.length) return
      for (const h of hits) {
        await notify({
          title: h.t.title,
          body: `${fmtTime(h.t.time, s.settings.clock)} · starts in ${h.remind} min`
        })
      }
      setState((prev) =>
        prev ? { ...prev, fired: [...prev.fired, ...hits.map((h) => h.key)].slice(-400) } : prev
      )
    }
    check()
    const id = setInterval(check, 30000)
    return () => clearInterval(id)
  }, [loaded])

  /* ---------- data file: export and import ---------- */
  const runExport = useCallback(async () => {
    const current = stateRef.current
    if (!current) return
    const res = await exportData(current).catch((err) => ({ ok: false, error: String(err) }))
    if (!res || res.canceled) return
    if (res.ok) setToast({ message: `Exported to ${res.path}` })
    else setToast({ message: res.error || 'Could not export' })
  }, [])

  const runImport = useCallback(async () => {
    const res = await importData().catch((err) => ({ ok: false, error: String(err) }))
    if (!res || res.canceled) return
    if (!res.ok) {
      setToast({ message: res.error || 'Could not read that file' })
      return
    }
    if (!looksLikeData(res.data)) {
      setToast({ message: 'That file is not a Qwerty data file' })
      return
    }
    setPendingImport({ data: res.data, path: res.path })
  }, [])

  // A scan only ever lands here after the person has looked at every row.
  const applyScan = useCallback(({ rows, semesters }) => {
    setState((st) => {
      if (!st) return st
      const merged = mergeScanResults(st.results, rows, semesters)
      return { ...st, results: normalizeResults(merged.results) }
    })
    setScanOpen(false)
    const sems = [...new Set(rows.map((r) => r.sem))].sort((a, b) => a - b)
    setToast({
      message: `Saved ${rows.length} subject${rows.length === 1 ? '' : 's'} across ${sems.length} semester${sems.length === 1 ? '' : 's'}`
    })
  }, [])

  const applyImport = useCallback(() => {
    if (!pendingImport) return
    const next = normalizeState(pendingImport.data)
    stateRef.current = next
    setState(next)
    saveData(next)
    setPendingImport(null)
    setShowSettings(false)
    const summary = summarizeState(next)
    const what = [
      summary.subjects ? `${summary.subjects} subject${summary.subjects === 1 ? '' : 's'}` : null,
      summary.tasks ? `${summary.tasks} task${summary.tasks === 1 ? '' : 's'}` : null
    ].filter(Boolean)
    setToast({ message: what.length ? `Imported ${what.join(' and ')}` : 'Imported an empty data file' })
  }, [pendingImport])

  /* ---------- actions ---------- */
  const addTask = useCallback((partial) => {
    const task = makeTask(partial)
    setState((s) => (s ? { ...s, tasks: [...s.tasks, task] } : s))
    return task
  }, [])

  const updateTask = useCallback((id, patch) => {
    setState((s) =>
      s
        ? {
            ...s,
            tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t))
          }
        : s
    )
  }, [])

  const deleteTask = useCallback((id) => {
    setState((s) => (s ? { ...s, tasks: s.tasks.filter((t) => t.id !== id) } : s))
  }, [])

  const toggleDone = useCallback((id) => {
    setState((s) => {
      if (!s) return s
      const t = s.tasks.find((x) => x.id === id)
      if (!t) return s
      const done = !t.done
      const stamp = new Date().toISOString()
      const seriesId = t.seriesId || (t.recurrence ? t.id : null)
      let tasks = s.tasks.map((x) => (x.id === id ? { ...x, done, doneAt: done ? stamp : null, seriesId, updatedAt: stamp } : x))
      if (done && t.recurrence) {
        const next = nextOccurrence({ ...t, seriesId }, todayKey())
        if (next && !tasks.some((x) => x.seriesId === next.seriesId && x.date === next.date)) tasks = [...tasks, next]
      }
      return { ...s, tasks }
    })
  }, [])

  // The command bar doubles as a palette: "theme paper" switches, "theme" lists.
  const runCommand = useCallback(
    (text) => {
      const m = String(text || '').trim().match(/^\/?theme\b\s*(.*)$/i)
      if (!m) return false
      const want = m[1].trim().toLowerCase()
      if (!want) {
        setShowThemes(true)
        return true
      }
      const hit = THEME_LIST.find((t) => t.id === want || t.name.toLowerCase() === want || t.name.toLowerCase().startsWith(want))
      if (hit) {
        setTheme(hit.id)
        return true
      }
      setToast({ message: `No theme called “${want}”` })
      return true
    },
    [setTheme]
  )

  const quickAdd = useCallback(
    (text) => {
      if (runCommand(text)) return
      const parsed = parseQuickAdd(text, { todayKey: todayKey(), now })
      const task = addTask({
        title: parsed.title || text,
        date: parsed.date,
        time: parsed.time,
        priority: parsed.priority,
        category: parsed.category || 'Personal',
        recurrence: parsed.recurrence,
        duration: parsed.duration,
        remind: parsed.remind
      })
      setCursor(parsed.date)
      setToast({
        message: `Added “${task.title}” · ${dayLabel(parsed.date)}${parsed.time ? ' ' + fmtTime(parsed.time, state ? state.settings.clock : '12') : ''}`
      })
    },
    [addTask, now, state, runCommand]
  )

  const saveDrawer = useCallback(
    (payload, id) => {
      if (id) {
        updateTask(id, payload)
        setToast({ message: 'Task saved' })
      } else {
        const task = addTask(payload)
        setToast({ message: `Added “${task.title}” · ${dayLabel(payload.date)}` })
      }
      setDrawer(null)
    },
    [addTask, updateTask]
  )

  const deleteWithUndo = useCallback(
    (id) => {
      const target = state ? state.tasks.find((t) => t.id === id) : null
      deleteTask(id)
      setToast({
        message: target ? `Deleted “${target.title}”` : 'Task deleted',
        action: target
          ? {
              label: 'Undo',
              onClick: () => setState((s) => (s ? { ...s, tasks: [...s.tasks, target] } : s))
            }
          : null
      })
    },
    [deleteTask, state]
  )

  const toggleRoutine = useCallback((id) => {
    setState((s) => {
      if (!s) return s
      const day = todayKey()
      return {
        ...s,
        routine: s.routine.map((r) => (r.id === id ? { ...r, doneDate: r.doneDate === day ? null : day } : r))
      }
    })
  }, [])

  const addRoutine = useCallback((label) => {
    setState((s) => (s ? { ...s, routine: [...s.routine, { id: uid(), label, doneDate: null }] } : s))
  }, [])

  const removeRoutine = useCallback((id) => {
    setState((s) => (s ? { ...s, routine: s.routine.filter((r) => r.id !== id) } : s))
  }, [])

  const addProject = useCallback((name) => {
    const clean = String(name || '').trim().slice(0, 40)
    if (!clean) return
    setState((s) => (s && !s.projects.includes(clean) ? { ...s, projects: [...s.projects, clean].slice(0, 20) } : s))
  }, [])

  const removeProject = useCallback((name) => {
    setState((s) => (s ? { ...s, projects: s.projects.filter((p) => p !== name) } : s))
  }, [])

  const completeFocus = useCallback(
    (session) => {
      const endedAt = new Date().toISOString()
      setState((s) => {
        if (!s) return s
        return {
          ...s,
          sessions: [...s.sessions, { id: uid(), minutes: session.minutes, subject: session.subject, project: session.project, startedAt: endedAt, endedAt }].slice(-2000)
        }
      })
      notify({
        title: 'Focus session done',
        body: `${session.minutes} min${session.subject ? ' · ' + session.subject : ''}${session.project ? ' · ' + session.project : ''}. Logged.`
      })
      setToast({ message: `${session.minutes} min logged${session.subject ? ' · ' + session.subject : ''}` })
    },
    []
  )

  const shiftPeriod = useCallback(
    (dir) => {
      if (view === 'day') setCursor((c) => addDays(c, dir))
      else if (view === 'week') setCursor((c) => addDays(c, 7 * dir))
      else if (view === 'month') setCursor((c) => addMonths(c, dir))
    },
    [view]
  )

  // Skipping setup must leave a working app, not an empty shell: fill the same
  // fields setup would have, and say in Settings that they are defaults.
  const skipSetup = useCallback(() => {
    setState((st) => {
      if (!st) return st
      return {
        ...st,
        profile: skippedProfile(st.profile),
        targetExam: { ...st.targetExam, name: st.targetExam.name || 'Semester exams' },
        settings: { ...st.settings, setupSkipped: true, seenKeys: true }
      }
    })
    setSetupOpen(false)
    setToast({ message: 'Setup skipped - defaults set. Change them any time in Settings.' })
  }, [])

  const closeKeys = useCallback(() => {
    setShowKeys(false)
    setState((st) => (st ? { ...st, settings: { ...st.settings, seenKeys: true } } : st))
  }, [])

  const focusAdd = useCallback(() => {
    if (addRef.current) {
      addRef.current.focus()
      addRef.current.select()
    }
  }, [])

  /* ---------- keyboard ---------- */
  const focusList = useMemo(() => {
    if (!state) return []
    const t = state.tasks
    if (view === 'day') return sortTasks(t.filter((x) => x.date === cursor)).map((x) => x.id)
    if (view === 'week') {
      const days = weekDays(cursor, state.settings.weekStart)
      return sortTasks(t.filter((x) => days.includes(x.date))).map((x) => x.id)
    }
    if (view === 'month') return sortTasks(t.filter((x) => x.date.slice(0, 7) === cursor.slice(0, 7))).map((x) => x.id)
    return sortTasks(t).map((x) => x.id)
  }, [state, view, cursor])

  const moveSel = useCallback(
    (dir) => {
      if (!focusList.length) return
      const i = focusList.indexOf(sel)
      const next = i === -1 ? (dir > 0 ? 0 : focusList.length - 1) : Math.min(focusList.length - 1, Math.max(0, i + dir))
      setSel(focusList[next])
    },
    [focusList, sel]
  )

  useEffect(() => {
    if (!sel) return
    const el = document.querySelector(`[data-task-id="${sel}"]`)
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }, [sel])

  // First run: the shortcut legend opens itself. Qwerty is keyboard-first.
  const legendShown = useRef(false)
  useEffect(() => {
    // Not before setup is answered: a fresh install would open the legend
    // behind the setup panel and leave it sitting there afterwards.
    if (!state || !state.profile.setupDone || legendShown.current) return
    legendShown.current = true
    if (!state.settings.seenKeys) setShowKeys(true)
  }, [state])

  useEffect(() => {
    const onKey = (e) => {
      const el = e.target
      const tag = (el && el.tagName ? el.tagName : '').toLowerCase()
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (el && el.isContentEditable)
      const mod = e.metaKey || e.ctrlKey
      const k = e.key

      if (mod && k.toLowerCase() === 'k') {
        e.preventDefault()
        focusAdd()
        return
      }
      if (mod && k.toLowerCase() === 'f') {
        e.preventDefault()
        setFocus({ preset: null })
        return
      }
      if (typing) return

      if (k === 'Escape') {
        closeKeys()
        setShowSettings(false)
        setShowThemes(false)
        setDrawer(null)
        setFocus(null)
        if (state && state.profile && state.profile.setupDone) setSetupOpen(false)
        return
      }
      if (mod || e.altKey) return
      if (e.shiftKey && (k === 'T')) {
        e.preventDefault()
        cycleTheme()
        return
      }
      if (e.shiftKey && (k === 'G')) {
        e.preventDefault()
        setShowThemes(true)
        return
      }

      if (k === '0') setView('overview')
      else if (k === '1') setView('day')
      else if (k === '2') setView('week')
      else if (k === '3') setView('month')
      else if (k === '4') setView('study')
      else if (k === '5') setView('tasks')
      else if (k === 't' || k === 'T') {
        setCursor(todayKey())
        setView('day')
      } else if (k === 'n' || k === 'N') {
        e.preventDefault()
        setDrawer({ date: cursor })
      } else if (k === 'f' || k === 'F') {
        e.preventDefault()
        setFocus({ preset: null })
      } else if (k === '?') setShowKeys((v) => !v)
      else if (k === '/') {
        setView('tasks')
        setTimeout(() => searchRef.current && searchRef.current.focus(), 30)
      } else if (k === 'j' || k === 'J' || k === 'ArrowDown') {
        e.preventDefault()
        moveSel(1)
      } else if (k === 'k' || k === 'K' || k === 'ArrowUp') {
        e.preventDefault()
        moveSel(-1)
      } else if (k === ' ' || k === 'x' || k === 'X') {
        e.preventDefault()
        if (sel) toggleDone(sel)
      } else if (k === 'Enter') {
        if (sel && state) {
          const t = state.tasks.find((x) => x.id === sel)
          if (t) setDrawer(t)
        }
      } else if (k === 'Delete' || k === 'Backspace') {
        e.preventDefault()
        if (sel) deleteWithUndo(sel)
      } else if (k === 'ArrowLeft') shiftPeriod(-1)
      else if (k === 'ArrowRight') shiftPeriod(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cursor, focusAdd, shiftPeriod, moveSel, sel, state, toggleDone, deleteWithUndo, closeKeys, cycleTheme])

  const period = useMemo(() => {
    if (view === 'overview') return state && state.profile.setupDone ? (state.profile.level === 'school' ? `Class ${state.profile.schoolClass || '—'}` : `Semester ${state.profile.semester || '—'}`) : 'Overview'
    if (view === 'day') return longDate(cursor)
    if (view === 'week') return `Week ${isoWeek(cursor)} · ${monthName(cursor)}`
    if (view === 'month') return `${monthName(cursor)} ${fromKey(cursor).getFullYear()}`
    if (view === 'study')
      return state && state.profile.level === 'school'
        ? `Class ${state.profile.schoolClass || '—'}`
        : `Semester ${state && state.profile.semester ? state.profile.semester : '—'}`
    return 'All tasks'
  }, [view, cursor, state])

  if (!state) {
    return (
      <div className="boot">
        <span className="brand-mark">Q</span>
        <span className="boot-word">Qwerty</span>
      </div>
    )
  }

  const streak = streakDays(state.tasks, state.sessions, todayKey())
  const totals = focusTotals(state.sessions, todayKey())

  return (
    <div className="app">
      <Sidebar
        view={view}
        onView={setView}
        tasks={state.tasks}
        settings={state.settings}
        onSettings={() => setShowSettings(true)}
        onKeys={() => setShowKeys(true)}
      />

      <div className="stage">
        <TopBar
          view={view}
          period={period}
          onPrev={() => shiftPeriod(-1)}
          onNext={() => shiftPeriod(1)}
          onToday={() => {
            setCursor(todayKey())
            setView('day')
          }}
          onNew={() => setDrawer({ date: cursor })}
          onFocus={() => setFocus({ preset: null })}
          onSettings={() => setShowSettings(true)}
          onKeys={() => setShowKeys(true)}
          isMax={isMax}
          showWindowControls={hasBridge}
          onAdd={quickAdd}
          addRef={addRef}
          clock={state.settings.clock}
        />

        <main className="main" key={view + cursor}>
          {view === 'overview' ? (
            <Dashboard
              state={state}
              subjects={subjects}
              tasks={state.tasks}
              now={now}
              onSetSemester={setSemester}
              onAddSubject={() => setSubjectEdit({})}
              onEditSubject={(s2) => setSubjectEdit(s2)}
              onDeleteSubject={deleteSubject}
              onOpen={(t) => setDrawer(t)}
              onFocus={(preset) => setFocus(preset || { preset: null })}
              onRunSetup={() => setSetupOpen(true)}
              onView={setView}
            />
          ) : null}

          {view === 'day' ? (
            <DayView
              dateKey={cursor}
              tasks={state.tasks}
              subjects={subjects}
              name={state.profile.name}
              routine={state.routine}
              settings={state.settings}
              now={now}
              onToggle={toggleDone}
              onOpen={(t) => setDrawer(t)}
              onAdd={(date) => setDrawer({ date })}
              onToggleRoutine={toggleRoutine}
              onAddRoutine={addRoutine}
              onRemoveRoutine={removeRoutine}
              onFocus={(t) => setFocus({ preset: t && t.subject ? { name: t.subject } : null })}
              onStudy={(s) => setFocus({ preset: { name: s.name } })}
              selectedId={sel}
            />
          ) : null}

          {view === 'week' ? (
            <WeekView
              dateKey={cursor}
              tasks={state.tasks}
              settings={state.settings}
              now={now}
              onOpen={(t) => setDrawer(t)}
              onToggle={toggleDone}
              onAdd={(date) => setDrawer({ date })}
              selectedId={sel}
              subjects={subjects}
            />
          ) : null}

          {view === 'month' ? (
            <MonthView
              dateKey={cursor}
              tasks={state.tasks}
              settings={state.settings}
              now={now}
              onOpen={(t) => setDrawer(t)}
              onDay={(k) => {
                setCursor(k)
                setView('day')
              }}
              onAdd={(date) => setDrawer({ date })}
              selectedId={sel}
              subjects={subjects}
            />
          ) : null}

          {view === 'study' ? (
            <StudyView
              state={state}
              tasks={state.tasks}
              now={now}
              onOpen={(t) => setDrawer(t)}
              onAddTask={(partial) => {
                const task = addTask(partial)
                setToast({ message: `Added “${task.title}”` })
              }}
              onFocus={(preset) => setFocus({ preset })}
              subjects={subjects}
              onSetSemester={setSemester}
              onAddSubject={() => setSubjectEdit({})}
              onEditSubject={(s2) => setSubjectEdit(s2)}
              onDeleteSubject={deleteSubject}
              projects={state.projects}
              onAddProject={addProject}
              onRemoveProject={removeProject}
              onScan={() => setScanOpen(true)}
              onAddBlock={(b) => {
                const task = addTask({
                  title: `${b.subject} study block`,
                  date: b.date,
                  time: b.time,
                  duration: b.minutes,
                  category: 'Study',
                  subject: b.subject,
                  kind: 'study',
                  priority: 'high'
                })
                setToast({ message: `Added “${task.title}” · ${dayLabel(b.date)}` })
              }}
            />
          ) : null}

          {view === 'tasks' ? (
            <AllTasks
              tasks={state.tasks}
              query={query}
              setQuery={setQuery}
              filters={filters}
              setFilters={setFilters}
              settings={state.settings}
              now={now}
              onOpen={(t) => setDrawer(t)}
              onToggle={toggleDone}
              onAdd={(date) => setDrawer({ date })}
              selectedId={sel}
              searchRef={searchRef}
            />
          ) : null}
        </main>
      </div>

      {drawer ? (
        <TaskDrawer
          initial={drawer}
          subjects={subjects}
          projects={state.projects}
          settings={state.settings}
          onSave={saveDrawer}
          onDelete={deleteWithUndo}
          onToggle={toggleDone}
          onClose={() => setDrawer(null)}
        />
      ) : null}

      {focus ? (
        <FocusTimer
          subjects={subjects}
          projects={state.projects}
          settings={state.settings}
          preset={focus.preset}
          onComplete={completeFocus}
          onClose={() => setFocus(null)}
        />
      ) : null}

      {showSettings ? (
        <Settings
          state={state}
          info={info}
          onChange={(patch) => setState((s) => (s ? { ...s, settings: { ...s.settings, ...patch } } : s))}
          onClose={() => setShowSettings(false)}
          onProfile={(patch) => setState((st) => (st ? { ...st, profile: { ...st.profile, ...patch } } : st))}
          onTargetExam={(patch) => setState((st) => (st ? { ...st, targetExam: { ...st.targetExam, ...patch } } : st))}
          onOpenThemes={() => {
            setShowSettings(false)
            setShowThemes(true)
          }}
          onRunSetup={() => {
            setShowSettings(false)
            setSetupOpen(true)
          }}
          onExport={runExport}
          onImport={runImport}
          onReveal={() => revealData()}
        />
      ) : null}

      {showKeys && state.profile.setupDone && !setupOpen ? (
        <Keys onClose={closeKeys} view={view} />
      ) : null}

      {showThemes ? (
        <ThemeGallery
          current={themeId}
          onPick={(id) => {
            setTheme(id)
            setShowThemes(false)
          }}
          onClose={() => setShowThemes(false)}
        />
      ) : null}

      {subjectEdit ? (
        <SubjectDrawer
          initial={subjectEdit && subjectEdit.id ? subjectEdit : null}
          semester={state.profile.semester}
          onSave={saveSubject}
          onDelete={deleteSubject}
          onClose={() => setSubjectEdit(null)}
        />
      ) : null}

      {setupOpen || !state.profile.setupDone ? (
        <Setup
          initial={{
            profile: state.profile,
            targetExam: state.targetExam,
            subjects,
            results: state.results
          }}
          onSkip={skipSetup}
          onFinish={(patch) => {
            setState((st) => {
              if (!st) return st
              const key = String(patch.profile.semester)
              const rec = st.curriculum[key] || { subjects: [], sgpa: null }
              return {
                ...st,
                profile: patch.profile,
                targetExam: patch.targetExam,
                results: normalizeResults(patch.results),
                settings: { ...st.settings, setupSkipped: false },
                curriculum: {
                  ...st.curriculum,
                  [key]: { ...rec, subjects: patch.subjects.length ? patch.subjects : rec.subjects }
                }
              }
            })
            setSetupOpen(false)
            setToast({ message: 'Setup saved' })
          }}
        />
      ) : null}

      {scanOpen ? (
        <ScanDialog defaultSemester={state.profile.semester} onSave={applyScan} onClose={() => setScanOpen(false)} />
      ) : null}

      {pendingImport ? (
        <ImportDialog
          file={pendingImport.path}
          incoming={summarizeState(normalizeState(pendingImport.data))}
          current={summarizeState(state)}
          onConfirm={applyImport}
          onCancel={() => setPendingImport(null)}
        />
      ) : null}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}
