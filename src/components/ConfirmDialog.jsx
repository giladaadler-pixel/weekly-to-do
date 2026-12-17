import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// A small yes/no popup in the frosted style: a title, an optional line of text, Cancel and
// a confirm button (soft red when `danger`, for deleting). Escape or a tap on the backdrop
// cancels. Focus starts on Cancel, the safe choice. Drawn into <body>, so it sits over
// everything (sheets, the profile view) and its Escape doesn't also close what's under it.
export default function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel, danger = false }) {
  const cancel = useRef(null);

  useEffect(() => {
    cancel.current?.focus();
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <div
      className="modal-backdrop confirm-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="modal confirm-dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {message && <p className="modal-note">{message}</p>}
        <div className="modal-buttons">
          <button ref={cancel} type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={danger ? "danger-button" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
