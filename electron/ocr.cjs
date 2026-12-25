'use strict'
// Reading text out of a photo, on this machine only.
//
// tesseract.js runs the OCR engine as WebAssembly inside a worker thread in the
// main process, with the English model shipped in the app. Nothing is sent
// anywhere: there is no network call in this file at all.
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const MAX_IMAGE_BYTES = 25 * 1024 * 1024
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff']
const MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff'
}

// The model lives next to this file in development, and in resources/ when the
// app is packaged.
function tessdataDir() {
  const local = path.join(__dirname, 'tessdata')
  if (fs.existsSync(path.join(local, 'eng.traineddata.gz'))) return local
  const packed = path.join(process.resourcesPath || '', 'tessdata')
  return packed
}

function hasModel() {
  try {
    return fs.existsSync(path.join(tessdataDir(), 'eng.traineddata.gz'))
  } catch (_) {
    return false
  }
}

// tesseract.js looks for a cached copy of the language before it ever tries to
// download one. Inside Electron its download path resolves through Chromium's
// fetch, which cannot open a file path, so the model is unpacked into that cache
// once and read from there from then on. No network is involved either way.
function ensureCachedModel(app) {
  const dir = path.join(app.getPath('userData'), 'ocr-cache')
  fs.mkdirSync(dir, { recursive: true })
  const target = path.join(dir, 'eng.traineddata')
  try {
    if (fs.existsSync(target) && fs.statSync(target).size > 1024) return dir
  } catch (_) {}
  const gz = fs.readFileSync(path.join(tessdataDir(), 'eng.traineddata.gz'))
  fs.writeFileSync(target, zlib.gunzipSync(gz))
  return dir
}

function createOcr({ app }) {
  let workerPromise = null
  let broken = null
  let progressSink = null

  async function getWorker() {
    if (broken) throw broken
    if (!workerPromise) {
      workerPromise = (async () => {
        // Required lazily: a broken install should not stop the app from opening.
        const { createWorker } = require('tesseract.js')
        const cachePath = ensureCachedModel(app)
        const worker = await createWorker('eng', 1, {
          langPath: tessdataDir(),
          cachePath,
          gzip: true,
          logger: (m) => {
            if (progressSink && m && typeof m.progress === 'number') {
              progressSink({ status: m.status || '', progress: Math.max(0, Math.min(1, m.progress)) })
            }
          },
          errorHandler: (err) => {
            console.error('[ocr]', err && err.message ? err.message : err)
          }
        })
        // Table columns are separated by runs of spaces, and that spacing is
        // how the columns are found later.
        await worker.setParameters({ preserve_interword_spaces: '1' })
        return worker
      })().catch((err) => {
        broken = err
        workerPromise = null
        throw err
      })
    }
    return workerPromise
  }

  async function recognize(bytes, onProgress) {
    if (!hasModel()) return { ok: false, error: 'The OCR language file is missing from this build.' }
    if (!bytes || !bytes.length) return { ok: false, error: 'No image data' }
    if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: 'That image is larger than 25 MB' }
    progressSink = typeof onProgress === 'function' ? onProgress : null
    const started = Date.now()
    try {
      const worker = await getWorker()
      const buffer = Buffer.isBuffer(bytes)
        ? bytes
        : Buffer.from(bytes.buffer || bytes, bytes.byteOffset || 0, bytes.byteLength || bytes.length)
      const { data } = await worker.recognize(buffer, {}, { blocks: true })
      let words = Array.isArray(data.words) ? data.words : []
      if (!words.length && Array.isArray(data.blocks)) {
        for (const block of data.blocks) {
          for (const para of block.paragraphs || []) {
            for (const line of para.lines || []) {
              for (const word of line.words || []) words.push(word)
            }
          }
        }
      }
      // Only what the parser needs crosses the bridge.
      const slim = words
        .filter((w) => w && w.text && w.bbox)
        .map((w) => ({
          text: w.text,
          confidence: typeof w.confidence === 'number' ? w.confidence : 0,
          bbox: { x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }
        }))
      return { ok: true, words: slim, text: String(data.text || ''), ms: Date.now() - started }
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) }
    } finally {
      progressSink = null
    }
  }

  // The file picker for a photo. The bytes come back as a data URL so the
  // renderer can preview and rescale it without a second round trip.
  async function pickImage(dialog, parent) {
    let res
    try {
      const opts = {
        title: 'Choose a scorecard photo',
        properties: ['openFile'],
        filters: [{ name: 'Images', extensions: IMAGE_EXTS }]
      }
      res = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts)
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) }
    }
    if (!res || res.canceled || !Array.isArray(res.filePaths) || !res.filePaths.length) return { ok: true, canceled: true }
    const file = res.filePaths[0]
    let stat
    try {
      stat = fs.statSync(file)
    } catch (err) {
      return { ok: false, error: `Could not read that file: ${err.message}`, path: file }
    }
    if (stat.size > MAX_IMAGE_BYTES) return { ok: false, error: 'That image is larger than 25 MB', path: file }
    let bytes
    try {
      bytes = fs.readFileSync(file)
    } catch (err) {
      return { ok: false, error: `Could not read that file: ${err.message}`, path: file }
    }
    const ext = String(path.extname(file)).replace('.', '').toLowerCase()
    const mime = MIME[ext] || 'image/png'
    return {
      ok: true,
      path: file,
      name: path.basename(file),
      bytes: stat.size,
      dataUrl: `data:${mime};base64,${bytes.toString('base64')}`
    }
  }

  async function stop() {
    const pending = workerPromise
    workerPromise = null
    if (!pending) return true
    try {
      const worker = await pending
      await worker.terminate()
    } catch (_) {
      // Nothing to shut down if it never started.
    }
    return true
  }

  return { recognize, pickImage, stop, hasModel }
}

module.exports = { createOcr, hasModel, tessdataDir, MAX_IMAGE_BYTES, IMAGE_EXTS }
