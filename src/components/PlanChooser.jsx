import { useEffect } from "react";
import { createPortal } from "react-dom";

// A small "which one?" dialog: a title, a prompt, and a button per option.
// options: [{ id, label }]. onPick(id); Cancel, Escape or the backdrop call onClose.
export default function PlanChooser({ title, prompt, options, onPick, onClose }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal plan-chooser" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {prompt && <p className="muted small-text">{prompt}</p>}
        <div className="plan-chooser-list">
          {options.map((o, i) => (
            <button key={o.id} type="button" className="ghost-button bordered" autoFocus={i === 0} onClick={() => onPick(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="modal-buttons">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
