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

module.exports = { widgetBounds, TOPBAR, MARGIN }
