import { useEffect, useRef } from "react";

// A small yes/no popup: a title, an optional line of text, Cancel and a confirm button.
// Escape or a tap on the backdrop cancels. Focus starts on Cancel, the safe choice.
export default function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }) {
  const cancel = useRef(null);

  useEffect(() => {
    cancel.current?.focus();
    const onKey = (event) => event.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{title}</h2>
        {message && <p className="modal-note">{message}</p>}
        <div className="modal-buttons">
          <button ref={cancel} type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
