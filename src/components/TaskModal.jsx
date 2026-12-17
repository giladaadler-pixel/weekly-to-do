import { useEffect, useState } from "react";
import PrioritySelect from "./PrioritySelect.jsx";
import DayPicker from "./DayPicker.jsx";
import { failFields } from "../lib/motion.js";

// onCreate(text, priority, days). days: picked weekdays (0 = Sun …). Empty = a one-off task.
export default function TaskModal({ onCreate, onCancel }) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [days, setDays] = useState([]);
  // Create was tapped with no title: the box is red until it has one.
  const [tried, setTried] = useState(false);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  function onSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      setTried(true);
      failFields(e.currentTarget.querySelector('input[aria-label="Title"]'));
      return;
    }
    onCreate(title, priority, days);
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form noValidate className="modal" onSubmit={onSubmit} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Create new task">
        <h2>Create new task</h2>
        <label className="field">
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Title"
            aria-invalid={(tried && !title.trim()) || undefined}
            autoFocus
          />
        </label>
        <label className="field">
          Priority
          <PrioritySelect value={priority} onChange={setPriority} />
        </label>
        <div className="field">
          Repeat on
          <DayPicker days={days} onChange={setDays} />
        </div>
        <div className="modal-buttons">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary blue">
            Create task
          </button>
        </div>
      </form>
    </div>
  );
}
