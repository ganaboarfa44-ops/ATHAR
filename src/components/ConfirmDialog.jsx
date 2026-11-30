import { useEffect, useId, useRef } from 'react'

/**
 * Accessible confirmation dialog built on the native <dialog> element
 * (focus is trapped, Escape cancels, focus returns to the trigger on close).
 */
export default function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel, onConfirm, onCancel }) {
  const ref = useRef(null)
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onClose={onCancel}
      onClick={(event) => {
        // A click on the backdrop targets the <dialog> itself.
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      {open && (
        <div className="dialog__body">
          <h2 id={titleId} className="dialog__title">
            {title}
          </h2>
          <p id={messageId} className="dialog__text">
            {message}
          </p>
          <div className="dialog__actions">
            <button type="button" className="btn btn--outline" onClick={onCancel} autoFocus>
              {cancelLabel}
            </button>
            <button type="button" className="btn btn--danger" onClick={onConfirm}>
              {confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}
