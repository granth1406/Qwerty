'use strict'
// The floating focus widget: a second, frameless window that survives the main
// window being minimised, sits above everything else, and can be dragged.
//
// It shows only while a session is open and the main window is not focused.
// The main window's renderer owns the session; this module only mirrors its
// state into the widget and relays the widget's buttons back.
const path = require('path')
const { BrowserWindow, screen } = require('electron')
const { widgetBounds, clampPoint } = require('./widgetpos.cjs')

const W = 236
const H = 84

function createWidget({ getMainWindow }) {
  let widget = null
  let state = null
  // Where the person last dragged it. Held here for the session, and handed to
  // the renderer so it survives a restart in the data file.
  let savedPos = null
  let moveTimer = null
  let placing = false
  let lastPlaced = null

  function send(payload) {
    if (!widget || widget.isDestroyed()) return
    try {
      widget.webContents.send('widget:state', payload)
    } catch (_err) {}
  }

  /* The saved point if there is one, pulled inside the work area it lands in;
     the top-right default otherwise. Never off screen, never over the app's
     own window buttons on a fresh start. */
  function targetBounds() {
    const main = getMainWindow()
    const display =
      main && !main.isDestroyed() ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay()
    if (!savedPos) return widgetBounds({ workArea: display.workArea, width: W, height: H })
    const near = screen.getDisplayMatching({ x: savedPos.x, y: savedPos.y, width: W, height: H })
    return clampPoint({ workArea: near.workArea, width: W, height: H, x: savedPos.x, y: savedPos.y })
  }

  function place() {
    const b = targetBounds()
    lastPlaced = { x: b.x, y: b.y }
    placing = true
    try {
      widget.setBounds(b)
    } catch (_err) {}
    placing = false
  }

  /* The position the renderer had saved, handed over once the data is loaded. */
  function setSavedPos(pos) {
    const ok = pos && typeof pos === 'object' && Number.isFinite(Number(pos.x)) && Number.isFinite(Number(pos.y))
    savedPos = ok ? { x: Math.round(Number(pos.x)), y: Math.round(Number(pos.y)) } : null
    if (savedPos && visible()) place()
  }

  /* A drag ends where the pointer leaves it. Save the clamped point, move the
     window onto it if it was hanging off an edge, and tell the renderer so it
     can write it into the data file. */
  function rememberPosition() {
    if (!widget || widget.isDestroyed() || placing) return
    const b = widget.getBounds()
    // A move we made ourselves is not a drag: leave the saved point alone.
    if (lastPlaced && b.x === lastPlaced.x && b.y === lastPlaced.y) return
    lastPlaced = null
    const display = screen.getDisplayMatching(b)
    const next = clampPoint({ workArea: display.workArea, width: W, height: H, x: b.x, y: b.y })
    savedPos = { x: next.x, y: next.y }
    if (b.x !== next.x || b.y !== next.y) {
      placing = true
      try {
        widget.setBounds(next)
      } catch (_err) {}
      placing = false
    }
    const main = getMainWindow()
    if (main && !main.isDestroyed()) {
      try {
        main.webContents.send('widget:pos', savedPos)
      } catch (_err) {}
    }
  }

  function ensure() {
    if (widget && !widget.isDestroyed()) return widget
    widget = new BrowserWindow({
      width: W,
      height: H,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: true,
      roundedCorners: true,
      backgroundColor: '#00000000',
      title: 'Qwerty focus',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        zoomFactor: 1,
        // A throttled renderer would make the clock stutter while the person
        // is working in another window, which is the whole point of this one.
        backgroundThrottling: false
      }
    })

    widget.setAlwaysOnTop(true, 'screen-saver')
    widget.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    widget.loadFile(path.join(__dirname, '..', 'dist', 'widget.html'))

    widget.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    widget.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith('file://')) event.preventDefault()
    })
    widget.webContents.on('did-finish-load', () => {
      if (state) send(state)
    })
    widget.on('moved', () => {
      if (placing) return
      if (moveTimer) clearTimeout(moveTimer)
      moveTimer = setTimeout(() => {
        moveTimer = null
        rememberPosition()
      }, 400)
    })
    widget.on('closed', () => {
      widget = null
    })
    return widget
  }

  function visible() {
    return Boolean(widget && !widget.isDestroyed() && widget.isVisible())
  }

  function show() {
    if (!state || !state.active) return
    ensure()
    place()
    if (!visible()) widget.showInactive()
    send(state)
  }

  function hide() {
    if (visible()) widget.hide()
  }

  /* The session's state, pushed by the main window's renderer. */
  function setState(next) {
    state = next && typeof next === 'object' ? next : null
    if (!state || !state.active) {
      hide()
      return
    }
    send(state)
    evaluate()
  }

  /* Show while a session is open and the main window is out of the way. */
  function evaluate() {
    const main = getMainWindow()
    if (!state || !state.active) return hide()
    const away = !main || main.isDestroyed() || !main.isFocused() || main.isMinimized()
    if (away) show()
    else hide()
  }

  /* The widget's own buttons, forwarded to the window that owns the session. */
  function relay(action) {
    const main = getMainWindow()
    if (!main || main.isDestroyed()) return
    const name = String(action || '')
    if (!['toggle', 'stop', 'open'].includes(name)) return
    if (name === 'open') {
      if (main.isMinimized()) main.restore()
      main.show()
      main.focus()
      return
    }
    try {
      main.webContents.send('widget:action', name)
    } catch (_err) {}
  }

  function destroy() {
    if (widget && !widget.isDestroyed()) widget.destroy()
    widget = null
  }

  return { setState, setSavedPos, evaluate, relay, show, hide, destroy, isVisible: visible }
}

module.exports = { createWidget, WIDGET_W: W, WIDGET_H: H }
