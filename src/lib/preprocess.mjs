// ============================================================
// Getting a phone photo into a shape OCR can read.
//
// Three things reliably break a scan of a marks card: it is small, it is
// colour with a gradient across it, and it is a degree or two off square.
// This scales it up, flattens it to grey and measures the tilt so the
// canvas can be turned back before anything is read.
//
// Everything happens on the person's own machine. Nothing is uploaded.
// ============================================================

export const OCR_MAX_SIDE = 2600
export const OCR_MIN_SIDE = 1800

// Luminance, 0-255, from RGBA bytes.
export function grayFromRgba(data, width, height) {
  const out = new Uint8Array(width * height)
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000
  }
  return out
}

// The angle, in degrees, at which the text lines up best.
//
// Text lines are darker than the gaps between them, so counting dark pixels
// along lines at a candidate angle gives a spiky profile when the angle is
// right and a flat one when it is wrong. Variance of that profile is the score.
export function skewAngle(gray, width, height, { max = 3, step = 0.25 } = {}) {
  let total = 0
  for (let i = 0; i < gray.length; i++) total += gray[i]
  const mean = total / gray.length
  const dark = mean * 0.72
  const points = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (gray[y * width + x] < dark) points.push(x, y)
    }
  }
  if (points.length < 200) return 0
  let best = 0
  let bestScore = -1
  for (let a = -max; a <= max + 1e-9; a += step) {
    const slope = Math.tan((a * Math.PI) / 180)
    const bins = new Uint32Array(height + Math.ceil(Math.abs(slope) * width) + 2)
    const offset = slope < 0 ? Math.ceil(-slope * width) : 0
    for (let i = 0; i < points.length; i += 2) {
      const row = Math.round(points[i + 1] + points[i] * slope) + offset
      if (row >= 0 && row < bins.length) bins[row]++
    }
    let sum = 0
    let sumSq = 0
    for (let i = 0; i < bins.length; i++) {
      const v = bins[i]
      sum += v
      sumSq += v * v
    }
    const score = sumSq - (sum * sum) / bins.length
    if (score > bestScore) {
      bestScore = score
      best = a
    }
  }
  return Math.round(best * 100) / 100
}

// Browser only: turn any picked file into the grey, upright, scaled bitmap the
// OCR worker gets.
export async function prepareImage(source) {
  const bitmap = await loadBitmap(source)
  const w = bitmap.width
  const h = bitmap.height
  const longest = Math.max(w, h)
  let scale = 1
  if (longest < OCR_MIN_SIDE) scale = Math.min(2.5, OCR_MIN_SIDE / longest)
  else if (longest > OCR_MAX_SIDE) scale = OCR_MAX_SIDE / longest
  const cw = Math.max(1, Math.round(w * scale))
  const ch = Math.max(1, Math.round(h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.filter = 'grayscale(1) contrast(1.12)'
  ctx.drawImage(bitmap, 0, 0, cw, ch)
  ctx.filter = 'none'

  // Measure the tilt on a small copy: it is the same angle, and it is fast.
  const probe = document.createElement('canvas')
  const pw = Math.min(520, cw)
  const ph = Math.max(1, Math.round((ch * pw) / cw))
  probe.width = pw
  probe.height = ph
  const pctx = probe.getContext('2d', { willReadFrequently: true })
  pctx.drawImage(canvas, 0, 0, pw, ph)
  const angle = skewAngle(grayFromRgba(pctx.getImageData(0, 0, pw, ph).data, pw, ph), pw, ph)

  let out = canvas
  if (Math.abs(angle) >= 0.2) {
    const turned = document.createElement('canvas')
    turned.width = cw
    turned.height = ch
    const tctx = turned.getContext('2d')
    tctx.fillStyle = '#fff'
    tctx.fillRect(0, 0, cw, ch)
    tctx.translate(cw / 2, ch / 2)
    tctx.rotate((-angle * Math.PI) / 180)
    tctx.drawImage(canvas, -cw / 2, -ch / 2)
    out = turned
  }
  const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'))
  if (bitmap.close) bitmap.close()
  return { blob, angle, width: cw, height: ch }
}

async function loadBitmap(source) {
  if (typeof source === 'string') {
    const img = new Image()
    img.src = source
    await img.decode()
    return img
  }
  if (typeof createImageBitmap === 'function') return createImageBitmap(source)
  const url = URL.createObjectURL(source)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
}

export async function blobToBytes(blob) {
  return new Uint8Array(await blob.arrayBuffer())
}
