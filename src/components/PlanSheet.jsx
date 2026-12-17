import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { canonicalLift, liftOptions } from "../lib/gym.js";
import { STARTER_PLANS, findPlanByName, movePlanExercise, suggestionsFor, toggleExercise } from "../lib/plans.js";
import Icon from "./Icons.jsx";
import Reveal from "./Reveal.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { failFields } from "../lib/motion.js";
import { GoalFields, validTarget } from "./PlanGoals.jsx";

// Create or edit one workout plan: its name, which exercises are in it, and their order.
// A starter name (Push day, Leg day…) shows suggested exercises to tap in or out; "Other…"
// opens the full exercise list and "+ New exercise". A suggestion joins your exercise list
// only once the plan is saved with it (see savePlan in App.jsx).
// This is also where you manage your exercises: add new ones, and ✕ removes one of your
// own from your list (built-ins can't be removed). Removing keeps its sets, and it stays
// in any plan that uses it, marked, until you take it out here.
// plan: { id?, name, exercises } — no id means a new plan, with name suggestions
// (Push day, Pull day…) above the name field.
// onSave({ id, name, exercises }) returns false when the name is blank.
// New plans only: once it has lifts, "+ Add a goal for this plan" slides open an optional
// goal (one of the plan's lifts, Target lbs, Due date), saved with the plan through
// onAddGoal({ lift, target, due }) as a normal strength goal. Closed, the plan saves alone.
export default function PlanSheet({ plan, gym, onSave, onDelete, onAddExercise, onForgetExercise, onAddGoal, onClose }) {
  const [name, setName] = useState(plan.name);
  const [exercises, setExercises] = useState(plan.exercises);
  // "" or the message under the name field.
  const [nameError, setNameError] = useState("");
  const [newName, setNewName] = useState("");
  const [newError, setNewError] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Whether "Other…" (the full exercise list and + New exercise) is open.
  const [showAll, setShowAll] = useState(false);
  const options = liftOptions(gym);
  const lower = exercises.map((e) => e.toLowerCase());
  // In the spelling you already use, if any, so sets and PRs stay together.
  const suggestions = suggestionsFor(name).map((s) => canonicalLift(s, gym));
  const toggle = (ex) => setExercises((list) => toggleExercise(list, ex));
  // The optional goal (new plans only).
  const offerGoal = !plan.id && Boolean(onAddGoal);
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalLift, setGoalLift] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDue, setGoalDue] = useState("");
  const [goalError, setGoalError] = useState(false);
  // A lift taken out of the plan can't stay the goal's lift.
  const goalLiftShown = exercises.includes(goalLift) ? goalLift : (exercises[0] ?? "");
  const withGoal = offerGoal && goalOpen && exercises.length > 0;

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Save checks everything first: every field that stops it shakes and turns red, and focus
  // goes to the first one (the name, then the goal's target).
  function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const twin = findPlanByName(gym.plans, name);
    const error = !name.trim()
      ? "Enter a plan name"
      : twin && twin.id !== plan.id
        ? `You already have ${twin.name}. Pick another name, or edit that one.`
        : "";
    const badGoal = withGoal && !validTarget(goalTarget);
    if (error || badGoal) {
      if (error) setNameError(error);
      if (badGoal) setGoalError(true);
      failFields(error && form.querySelector("#plan-name"), badGoal && form.querySelector("#plan-goal-target"));
      return;
    }
    if (!onSave({ id: plan.id, name, exercises })) {
      setNameError("Enter a plan name");
      failFields(form.querySelector("#plan-name"));
      return;
    }
    if (withGoal) onAddGoal({ lift: goalLiftShown, target: goalTarget, due: goalDue });
    onClose();
  }

  function addNew(e) {
    const lift = canonicalLift(newName, gym);
    if (!lift) {
      setNewError(true);
      failFields(e?.currentTarget?.closest(".plan-new")?.querySelector("input"));
      return;
    }
    onAddExercise(lift);
    if (!lower.includes(lift.toLowerCase())) setExercises((list) => [...list, lift]);
    setNewName("");
  }

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <form
        noValidate
        className="modal plan-sheet"
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={plan.id ? `Edit ${plan.name}` : "New plan"}
      >
        <h2>{plan.id ? "Edit plan" : "New plan"}</h2>
        {!plan.id && (
          <div className="plan-starters" role="group" aria-label="Name suggestions">
            {STARTER_PLANS.map((s) => (
              <button
                key={s}
                type="button"
                className="rest-preset"
                aria-pressed={name === s}
                onClick={() => {
                  setName(s);
                  setNameError("");
                }}
              >
                {s.replace(/ day$/, "")}
              </button>
            ))}
          </div>
        )}
        <div className="form-field">
          <label htmlFor="plan-name">Name</label>
          <input
            id="plan-name"
            className="text-input"
            maxLength={40}
            value={name}
            autoFocus={!plan.name}
            aria-invalid={Boolean(nameError) || undefined}
            aria-describedby={nameError ? "plan-name-error" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              // A blank name stays red until it has text; other errors clear on any change.
              if (e.target.value.trim() || nameError !== "Enter a plan name") setNameError("");
            }}
          />
          {nameError && (
            <span id="plan-name-error" className="field-error" role="alert">
              {nameError}
            </span>
          )}
        </div>

        <div className="plan-pick">
          {suggestions.length > 0 && (
            <>
              <span className="muted small-text" id="plan-suggested">
                Suggested for {name.trim().replace(/\s+/g, " ")}
              </span>
              <div className="plan-chips" role="group" aria-labelledby="plan-suggested">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="rest-preset plan-chip"
                    aria-pressed={lower.includes(s.toLowerCase())}
                    onClick={() => toggle(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
          <button
            type="button"
            className="rest-preset plan-other"
            aria-expanded={showAll}
            aria-controls="plan-all-exercises"
            onClick={() => setShowAll((v) => !v)}
          >
            Other…
          </button>
        </div>

        {showAll && (
          <fieldset className="plan-pick" id="plan-all-exercises">
            <legend className="muted small-text">All exercises</legend>
            <div className="plan-chips">
              {options.map((o) => {
                const own = gym.customLifts.includes(o);
                return (
                  <span key={o} className={`plan-chip-wrap${own ? " own" : ""}`}>
                    <button
                      type="button"
                      className="rest-preset plan-chip"
                      aria-pressed={lower.includes(o.toLowerCase())}
                      onClick={() => toggle(o)}
                    >
                      {o}
                    </button>
                    {own && onForgetExercise && (
                      <button
                        type="button"
                        className="plan-chip-remove"
                        onClick={() => onForgetExercise(o)}
                        aria-label={`Remove ${o} from your list. Its sets and plans stay.`}
                        title="Remove from your list. Its sets and plans stay."
                      >
                        <Icon name="close" size={10} />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
            <div className="plan-new">
              <input
                className="text-input"
                maxLength={40}
                placeholder="+ New exercise"
                aria-label="New exercise"
                aria-invalid={newError || undefined}
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setNewError(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addNew(e);
                  }
                }}
              />
              <button type="button" className="ghost-button bordered" onClick={addNew}>
                Add
              </button>
            </div>
            {newError && (
              <span className="field-error" role="alert">
                Enter an exercise name
              </span>
            )}
          </fieldset>
        )}

        <div className="plan-order">
          <span className="muted small-text">In this plan, in order</span>
          {exercises.length === 0 && <p className="muted small-text">No exercises yet — you can add them later.</p>}
          <ol className="plan-order-list">
            {exercises.map((ex, i) => {
              // Only one that was already in the plan: a suggestion you just tapped in isn't
              // on your list yet, and joins it when you save.
              const removed =
                !options.some((o) => o.toLowerCase() === ex.toLowerCase()) &&
                plan.exercises.some((p) => p.toLowerCase() === ex.toLowerCase());
              return (
                <li key={ex} className="plan-order-row">
                  <span className="plan-order-name">
                    {ex}
                    {removed && <span className="muted small-text"> · removed from your list</span>}
                  </span>
                  <button
                    type="button"
                    className="square-button small"
                    disabled={i === 0}
                    onClick={() => setExercises((list) => movePlanExercise(list, i, -1))}
                    aria-label={`Move ${ex} up`}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className="square-button small"
                    disabled={i === exercises.length - 1}
                    onClick={() => setExercises((list) => movePlanExercise(list, i, 1))}
                    aria-label={`Move ${ex} down`}
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    className="square-button small"
                    onClick={() => setExercises((list) => toggleExercise(list, ex))}
                    aria-label={`Take ${ex} out of this plan`}
                  >
                    <Icon name="close" size={12} />
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {offerGoal && exercises.length > 0 && (
          <div className={`plan-goal${goalOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="plan-goal-toggle"
              aria-expanded={goalOpen}
              aria-controls="plan-goal-fields"
              onClick={() => {
                setGoalOpen((o) => !o);
                setGoalError(false);
              }}
            >
              {goalOpen ? "Skip the goal" : "+ Add a goal for this plan"}
            </button>
            <Reveal open={goalOpen}>
              <div id="plan-goal-fields" className="plan-goal-fields">
                <label className="form-field">
                  <span>Lift</span>
                  <select className="text-input" value={goalLiftShown} onChange={(e) => setGoalLift(e.target.value)}>
                    {exercises.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </select>
                </label>
                <GoalFields
                  target={goalTarget}
                  onTarget={(v) => {
                    setGoalTarget(v);
                    if (validTarget(v)) setGoalError(false);
                  }}
                  due={goalDue}
                  onDue={setGoalDue}
                  idPrefix="plan-goal"
                  targetInvalid={goalError}
                />
                {goalError && (
                  <span className="field-error" role="alert">
                    Enter a target above 0, or skip the goal
                  </span>
                )}
              </div>
            </Reveal>
          </div>
        )}

        <div className="modal-buttons">
          {plan.id && (
            <button type="button" className="delete-button" onClick={() => setConfirmingDelete(true)}>
              Delete plan
            </button>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary blue">
            Save
          </button>
        </div>
        {confirmingDelete && (
          <ConfirmDialog
            title="Delete this plan?"
            message="Past workouts stay in History."
            confirmLabel="Delete"
            danger
            onConfirm={() => {
              onDelete(plan.id);
              onClose();
            }}
            onCancel={() => setConfirmingDelete(false)}
          />
        )}
      </form>
    </div>,
    document.body,
  );
}
