'use strict'
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('qwerty', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  info: () => ipcRenderer.invoke('app:info'),
  notify: (payload) => ipcRenderer.invoke('notify', payload),
  revealData: () => ipcRenderer.invoke('data:reveal'),
  exportData: (data) => ipcRenderer.invoke('data:export', data),
  importData: () => ipcRenderer.invoke('data:import'),
  setWindowBg: (color) => ipcRenderer.invoke('win:bg', color),
  ocr: {
    pick: () => ipcRenderer.invoke('ocr:pick'),
    recognize: (bytes) => ipcRenderer.invoke('ocr:recognize', bytes),
    onProgress: (cb) => {
      const handler = (_e, payload) => cb(payload)
      ipcRenderer.on('ocr:progress', handler)
      return () => ipcRenderer.removeListener('ocr:progress', handler)
    }
  },
  win: {
    minimize: () => ipcRenderer.invoke('win:minimize'),
    toggleMax: () => ipcRenderer.invoke('win:maximize'),
    close: () => ipcRenderer.invoke('win:close'),
    isMaximized: () => ipcRenderer.invoke('win:is-maximized')
  },
  onMaximized: (cb) => {
    const handler = (_e, isMax) => cb(Boolean(isMax))
    ipcRenderer.on('win:maximized', handler)
    return () => ipcRenderer.removeListener('win:maximized', handler)
  }
})
