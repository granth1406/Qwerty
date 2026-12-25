'use strict'
// Plain Node file storage. No database, no native modules, no network.
const fs = require('fs')
const path = require('path')

const FILE_NAME = 'qwerty-data.json'
const MAX_BYTES = 8 * 1024 * 1024

function createStore(getDir) {
  const filePath = () => path.join(getDir(), FILE_NAME)

  function load() {
    const p = filePath()
    try {
      const raw = fs.readFileSync(p, 'utf8')
      const data = JSON.parse(raw)
      return { ok: true, data, path: p }
    } catch (err) {
      if (err && err.code === 'ENOENT') return { ok: true, data: null, path: p }
      // Corrupt file: keep it, report it, do not crash the app.
      return { ok: false, error: String(err && err.message ? err.message : err), path: p, data: null }
    }
  }

  function save(data) {
    const p = filePath()
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: 'Refusing to save: payload is not an object' }
    }
    const json = JSON.stringify(data, null, 2)
    if (Buffer.byteLength(json, 'utf8') > MAX_BYTES) {
      return { ok: false, error: 'Refusing to save: data larger than 8 MB' }
    }
    fs.mkdirSync(path.dirname(p), { recursive: true })
    const tmp = p + '.tmp'
    fs.writeFileSync(tmp, json, 'utf8')
    // Keep one previous copy so a bad write can never destroy the schedule.
    try {
      if (fs.existsSync(p)) fs.copyFileSync(p, p + '.bak')
    } catch (_) {}
    fs.renameSync(tmp, p)
    return { ok: true, path: p, bytes: fs.statSync(p).size }
  }

  return { path: filePath, load, save }
}

module.exports = { createStore, FILE_NAME }
