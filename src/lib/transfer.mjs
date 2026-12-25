// Import and export of the whole data file.
//
// The app ships empty. Anything a person wants in it arrives either through
// setup or through a JSON file they import, so these helpers do the two things
// that flow needs: recognise a Qwerty file, and describe what is in it before
// it replaces what is already there.
import { subjectsOf } from './academics.mjs'

const KEYS = ['tasks', 'profile', 'curriculum', 'subjects', 'results', 'projects', 'routine', 'settings', 'targetExam', 'sessions']

export function looksLikeData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  return KEYS.some((k) => k in data)
}

export function summarizeState(state) {
  const s = state && typeof state === 'object' ? state : {}
  const results = s.results && typeof s.results === 'object' ? s.results : {}
  const semesters = Array.isArray(results.semesters) ? results.semesters.length : 0
  const marks = Array.isArray(results.subjects) ? results.subjects.length : 0
  let subjects = 0
  try {
    subjects = subjectsOf(s).length
  } catch (_) {
    subjects = 0
  }
  const profile = s.profile && typeof s.profile === 'object' ? s.profile : {}
  return {
    name: typeof profile.name === 'string' ? profile.name : '',
    course: typeof profile.degree === 'string' ? profile.degree : '',
    semester: Number.isFinite(Number(profile.semester)) ? Number(profile.semester) : null,
    tasks: Array.isArray(s.tasks) ? s.tasks.length : 0,
    subjects,
    results: semesters + marks,
    projects: Array.isArray(s.projects) ? s.projects.length : 0
  }
}

export function describeImport(incoming, current) {
  const parts = []
  if (incoming.subjects) parts.push(`${incoming.subjects} subject${incoming.subjects === 1 ? '' : 's'}`)
  if (incoming.results) parts.push(`${incoming.results} past result${incoming.results === 1 ? '' : 's'}`)
  if (incoming.tasks) parts.push(`${incoming.tasks} task${incoming.tasks === 1 ? '' : 's'}`)
  if (incoming.projects) parts.push(`${incoming.projects} project${incoming.projects === 1 ? '' : 's'}`)
  const inside = parts.length ? parts.join(', ') : 'no subjects, results or tasks'
  const nowParts = []
  if (current.subjects) nowParts.push(`${current.subjects} subject${current.subjects === 1 ? '' : 's'}`)
  if (current.tasks) nowParts.push(`${current.tasks} task${current.tasks === 1 ? '' : 's'}`)
  if (current.results) nowParts.push(`${current.results} past result${current.results === 1 ? '' : 's'}`)
  if (current.projects) nowParts.push(`${current.projects} project${current.projects === 1 ? '' : 's'}`)
  const replaces = nowParts.length ? nowParts.join(', ') : 'an empty app'
  return { inside, replaces }
}
