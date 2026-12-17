import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { formatShort } from "../lib/dates.js";
import { liftOptions } from "../lib/gym.js";
import Icon from "./Icons.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { failFields } from "../lib/motion.js";
import LiftField, { OTHER, resolveLift, useLiftChoice } from "./LiftField.jsx";

// A target as typed is valid when it's a number above 0.
export const validTarget = (t) => Number(String(t).trim() || NaN) > 0;

// Strength goals on the Plans tab, under "Your workout plans": one compact frosted row per
// goal (lift → target, due date, delete after "Delete this goal?"), or "No goals yet.", then
// "+ Add goal", which opens a small popup.
export default function PlanGoals({ gym, gymActions }) {
  const [adding, setAdding] = useState(false);
  // The goal waiting on "Delete this goal?", or null.
  const [deleting, setDeleting] = useState(null);
  const cancelDelete = useCallback(() => setDeleting(null), []);
  const { lifts } = gym;

  return (
    <section className="gym-plans plan-goals" aria-labelledby="plan-goals-title">
      <div className="choose-workout-head">
        <h2 id="plan-goals-title" className="choose-workout-title">
          Strength goals
        </h2>
      </div>
      {lifts.length === 0 ? (
        <p className="empty-text">No goals yet.</p>
      ) : (
        <ul className="goal-rows">
          {lifts.map((g) => (
            <li key={g.id} className="goal-row">
              <span className="goal-row-text">
                <span className="goal-row-lift">{g.lift}</span>{" "}
                <span className="goal-row-target num">→ {g.target} lbs</span>
              </span>
              {g.due && <span className="goal-row-due num">Due {formatShort(g.due)}</span>}
              <button
                type="button"
                className="square-button small goal-row-delete"
                aria-label={`Delete goal ${g.lift} ${g.target} lbs`}
                onClick={() => setDeleting(g)}
              >
                <Icon name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="plan-goals-actions">
        <button type="button" className="accent-button plan-goals-add" onClick={() => setAdding(true)}>
          + Add goal
        </button>
      </div>
      {adding && <GoalSheet gym={gym} onSave={gymActions.addLift} onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete this goal?"
          message={`${deleting.lift} → ${deleting.target} lbs`}
          confirmLabel="Delete"
          danger
          onConfirm={() => {
            gymActions.removeLift(deleting.id);
            setDeleting(null);
          }}
          onCancel={cancelDelete}
        />
      )}
    </section>
  );
}

// Target lbs and Due date (optional): shared by the add-goal popup and the new-plan sheet.
// targetInvalid: the target box gets the red border (after a submit it couldn't pass).
export function GoalFields({ target, onTarget, due, onDue, idPrefix, targetInvalid = false }) {
  return (
    <div className="goal-fields">
      <label className="form-field">
        <span>Target lbs</span>
        <input
          id={`${idPrefix}-target`}
          className="text-input"
          type="number"
          inputMode="decimal"
          min="1"
          aria-invalid={targetInvalid || undefined}
          value={target}
          onChange={(e) => onTarget(e.target.value)}
        />
      </label>
      <label className="form-field goal-due">
        <span>Due date (optional)</span>
        <input className="text-input" type="date" value={due} onChange={(e) => onDue(e.target.value)} />
      </label>
    </div>
  );
}

// The "+ Add goal" popup: Lift (every lift, your own included, or a new one via Other…),
// Target lbs and Due date. Save only saves with a lift and a target above 0; tapping it
// before then shakes what's missing, marks it red until it's fixed, and focuses the first.
// onSave({ lift, target, due }) returns false if the goal isn't valid.
function GoalSheet({ gym, onSave, onClose }) {
  const lift = useLiftChoice("");
  const [target, setTarget] = useState("");
  const [due, setDue] = useState("");
  const hasLift = lift.choice === OTHER ? lift.name.trim() !== "" : lift.choice !== "";
  const ready = hasLift && validTarget(target);
  // Save was tapped while something was missing: mark what still is.
  const [tried, setTried] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !e.defaultPrevented && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function onSubmit(e) {
    e.preventDefault();
    if (!ready) {
      setTried(true);
      const f = e.currentTarget;
      if (lift.choice === OTHER && !hasLift) lift.showError();
      failFields(
        !hasLift && (f.querySelector(".lift-other input") ?? f.querySelector(".lift-field select")),
        !validTarget(target) && f.querySelector("#goal-sheet-target"),
      );
      return;
    }
    const name = resolveLift(lift, gym, e.currentTarget);
    if (!name || !validTarget(target)) return;
    if (onSave({ lift: name, target, due }) !== false) onClose();
  }

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <form
        noValidate
        className="modal goal-sheet"
        role="dialog"
        aria-label="New strength goal"
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>New goal</h2>
        <LiftField field={lift} options={liftOptions(gym)} placeholder="Choose a lift" invalid={tried && !hasLift} />
        <GoalFields
          target={target}
          onTarget={setTarget}
          due={due}
          onDue={setDue}
          idPrefix="goal-sheet"
          targetInvalid={tried && !validTarget(target)}
        />
        <div className="modal-buttons">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
