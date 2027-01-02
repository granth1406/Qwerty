'use strict'
// The floating focus widget: a second, frameless window that survives the main
// window being minimised, sits above everything else, and can be dragged.
//
// It shows only while a session is open and the main window is not focused.
// The main window's renderer owns the session; this module only mirrors its
// state into the widget and relays the widget's buttons back.
const path = require('path')
const { BrowserWindow, screen } = require('electron')
const { widgetBounds } = require('./widgetpos.cjs')

const W = 236
const H = 84

function createWidget({ getMainWindow }) {
  let widget = null
  let state = null

  function send(payload) {
    if (!widget || widget.isDestroyed()) return
    try {
      widget.webContents.send('widget:state', payload)
    } catch (_err) {}
  }

  function place() {
    const main = getMainWindow()
    const display =
      main && !main.isDestroyed() ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay()
    try {
      widget.setBounds(widgetBounds({ workArea: display.workArea, width: W, height: H }))
    } catch (_err) {}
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

  return { setState, evaluate, relay, show, hide, destroy, isVisible: visible }
}

module.exports = { createWidget, WIDGET_W: W, WIDGET_H: H }
