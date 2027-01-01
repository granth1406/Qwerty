// The exam period someone already set up (targetExam) is a date range, not one
// day. It stays exactly where it was saved and keeps drawing on the day, week
// and month views; individual exams are drawn on top of it.

export function examRange(targetExam) {
  if (!targetExam || !targetExam.date) return null
  const start = String(targetExam.date)
  const end = targetExam.endDate && String(targetExam.endDate) >= start ? String(targetExam.endDate) : start
  return { start, end, name: String(targetExam.name || 'Exams'), single: start === end }
}

export function examRangeOn(targetExam, dateKey) {
  const r = examRange(targetExam)
  if (!r || !dateKey) return null
  if (dateKey < r.start || dateKey > r.end) return null
  const day = Math.round((new Date(`${dateKey}T00:00:00`) - new Date(`${r.start}T00:00:00`)) / 86400000) + 1
  const total = Math.round((new Date(`${r.end}T00:00:00`) - new Date(`${r.start}T00:00:00`)) / 86400000) + 1
  return { ...r, day, total }
}
