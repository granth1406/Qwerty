import React, { useEffect } from 'react'
import Icon from './Icon.jsx'

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(onClose, 4200)
    return () => clearTimeout(id)
  }, [toast, onClose])
  if (!toast) return null
  return (
    <div className="toast" role="status">
      <span className="toast-dot" />
      <span className="toast-text">{toast.message}</span>
      {toast.action ? (
        <button
          className="toast-action"
          onClick={() => {
            toast.action.onClick()
            onClose()
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button className="toast-x" onClick={onClose} aria-label="Dismiss">
        <Icon name="close" size={12} />
      </button>
    </div>
  )
}
