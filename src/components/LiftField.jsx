import { useId, useRef, useState } from "react";
import { LIFTS, canonicalLift, liftOptions } from "../lib/gym.js";
import { shake } from "../lib/motion.js";

export const OTHER = "__other__";

// State for one Lift field: the dropdown choice (a lift, OTHER while typing a new one, or
// "" for none yet), the typed name, and whether to show "Enter an exercise name".
// initial: the first choice — a lift (Bench press by default), or "" to start with none.
export function useLiftChoice(initial = LIFTS[0]) {
  const [choice, setChoice] = useState(initial);
  const [name, setName] = useState("");
  const [error, setError] = useState(false);
  // What the dropdown showed before "Other…", for Esc.
  const previous = useRef(initial);
  return {
    choice,
    name,
    error,
    choose(value) {
      if (value === OTHER && choice !== OTHER) previous.current = choice;
      setChoice(value);
      setError(false);
    },
    type(value) {
      setName(value);
      setError(false);
    },
    // Back to the dropdown (Esc), or straight to a lift (after saving a new one).
    pick(lift = previous.current) {
      setChoice(lift);
      setName("");
      setError(false);
    },
    showError() {
      setError(true);
    },
  };
}

// The Lift dropdown, plus a name box under it when "Other…" is picked.
// Enter in the box submits the form; Esc goes back to the dropdown.
// placeholder: shown as the empty first option (like "Choose a lift"), for a field that can
// have no lift chosen; choosing it again clears the lift.
// invalid: the dropdown gets the red border (a form couldn't submit without a lift).
export default function LiftField({ field, options, placeholder, invalid = false }) {
  const id = useId();
  const selectRef = useRef(null);
  const other = field.choice === OTHER;
  const empty = placeholder != null && field.choice === "";
  // A removed lift that was still selected falls back to the first one.
  const value = empty || other || options.includes(field.choice) ? field.choice : options[0];

  function onKeyDown(e) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    field.pick();
    requestAnimationFrame(() => selectRef.current?.focus());
  }

  return (
    <div className="form-field lift-field">
      <label htmlFor={`${id}-select`}>Lift</label>
      <select
        id={`${id}-select`}
        ref={selectRef}
        className="text-input"
        value={value}
        aria-invalid={(invalid && !other) || undefined}
        onChange={(e) => field.choose(e.target.value)}
      >
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
        <option value={OTHER}>Other…</option>
      </select>
      {other && (
        <div className="lift-other">
          <input
            className="text-input"
            type="text"
            autoFocus
            maxLength={40}
            placeholder="Exercise name (e.g. Incline DB press)"
            aria-label="Exercise name"
            aria-invalid={field.error || (invalid && !field.name.trim()) || undefined}
            aria-describedby={field.error ? `${id}-error` : undefined}
            value={field.name}
            onChange={(e) => field.type(e.target.value)}
            onKeyDown={onKeyDown}
          />
          {field.error && (
            <span id={`${id}-error`} className="field-error" role="alert">
              Enter an exercise name
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// The lift a form should save, or "" if none is chosen yet, or "" (after showing the error
// and focusing the box) if "Other…" is blank. A typed name takes the spelling of a lift it
// matches, ignoring case.
export function resolveLift(field, gym, form) {
  if (field.choice === "") return "";
  if (field.choice !== OTHER) return liftOptions(gym).includes(field.choice) ? field.choice : LIFTS[0];
  const lift = canonicalLift(field.name, gym);
  if (!lift) {
    field.showError();
    const input = form.querySelector(".lift-other input");
    input?.focus();
    shake(input);
  }
  return lift;
}
