'use strict'
// Where the floating focus widget sits.
//
// It is a separate always-on-top window pinned to the top-right of the work
// area, pushed down past the app's own title bar. That title bar is 50px tall
// and carries minimise, maximise and close at its right end, so the widget
// starts 10px below it: at the top right of the screen, and never over those
// three buttons when the main window is maximised.
//
// Pure maths with no Electron in it, so the placement can be checked without a
// display.

const TOPBAR = 50 // .topbar height in the app
const MARGIN = 10 // gap to the screen edge and to the title bar
const MIN_W = 180
const MIN_H = 60

function widgetBounds({ workArea, width, height, topbar = TOPBAR, margin = MARGIN }) {
  const area = workArea || { x: 0, y: 0, width: 1280, height: 800 }
  const w = Math.max(MIN_W, Math.round(width))
  const h = Math.max(MIN_H, Math.round(height))
  // Never off the left or top of the work area on a narrow screen.
  const x = Math.max(area.x, area.x + area.width - margin - w)
  const y = Math.max(area.y, area.y + topbar + margin)
  return { x: Math.round(x), y: Math.round(y), width: w, height: h }
}

/* A point the person dragged the widget to, pulled back inside a work area.
   Used both when saving a drag and when restoring one, so a monitor that is no
   longer there cannot leave the widget off screen. */
function clampPoint({ workArea, width, height, x, y, margin = 0 }) {
  const area = workArea || { x: 0, y: 0, width: 1280, height: 800 }
  const w = Math.max(MIN_W, Math.round(width))
  const h = Math.max(MIN_H, Math.round(height))
  const minX = area.x + margin
  const minY = area.y + margin
  const maxX = Math.max(minX, area.x + area.width - margin - w)
  const maxY = Math.max(minY, area.y + area.height - margin - h)
  const nx = Math.min(Math.max(Number(x) || 0, minX), maxX)
  const ny = Math.min(Math.max(Number(y) || 0, minY), maxY)
  return { x: Math.round(nx), y: Math.round(ny), width: w, height: h }
}

module.exports = { widgetBounds, clampPoint, TOPBAR, MARGIN }
