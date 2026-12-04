import { useState } from "react";
import { MAX_PLANS } from "../lib/plans.js";
import Icon from "./Icons.jsx";
import PlanSheet from "./PlanSheet.jsx";
import PlanChooser from "./PlanChooser.jsx";

// "Your workout plans": big cards, or "No plans yet", then "+ Add/Edit workout plan", which
// asks which plan to edit or to add a new one (only under MAX_PLANS — anyone with more still
// sees them all). Editing or deleting a plan leaves its logged sets alone (they keep the
// plan name). Used in two places:
// - Choose your workout (pass onPick): the screen "Start gym session" opens, in place of the
//   Gym tabs. Tapping a card starts a session with it; also Back (onBack) and "Start without
//   a plan". onPick(planId or null).
// - The Plans tab (no onPick): tapping a card opens it for editing. Never starts a session.
//   No buttons below the cards: the Gym page's "+ Add workout plan" sets creating, which
//   opens a new plan here; onCreateClose() is called when that sheet closes (saved or not).
// onCalendar(plan) is optional.
export default function GymPlans({ gym, gymActions, onPick, onBack, onCalendar, creating, onCreateClose }) {
  const choosing = Boolean(onPick);
  // The plan open in the sheet: { id?, name, exercises }, or null.
  const [editing, setEditing] = useState(null);
  // The "which plan?" list for Add/Edit is open.
  const [managing, setManaging] = useState(false);
  const { plans } = gym;
  const full = plans.length >= MAX_PLANS;
  const newPlan = { name: "", exercises: [] };
  // The sheet shows the plan being edited, or a new one when the page asks (creating).
  const sheetPlan = editing ?? (creating ? newPlan : null);

  function closeSheet() {
    if (!editing) onCreateClose?.();
    setEditing(null);
  }

  function onAddEdit() {
    if (plans.length) setManaging(true);
    else setEditing(newPlan);
  }

  function onManagePick(id) {
    setManaging(false);
    setEditing(id === NEW ? newPlan : plans.find((p) => p.id === id));
  }

  return (
    <section className="gym-plans choose-workout" aria-labelledby="your-plans">
      <div className="choose-workout-head">
        {onBack && (
          <button type="button" className="ghost-button bordered workout-back" onClick={onBack}>
            <Icon name="prev" size={16} /> Back
          </button>
        )}
        <h2 id="your-plans" className="choose-workout-title">
          Your workout plans
        </h2>
      </div>
      {plans.length === 0 ? (
        <p className="muted">No plans yet</p>
      ) : (
        <div className="plan-grid">
          {plans.map((p) => (
            <article key={p.id} className="plan-card" aria-label={p.name}>
              <button
                type="button"
                className="plan-card-pick"
                onClick={() => (choosing ? onPick(p.id) : setEditing(p))}
              >
                <span className="kicker accent">
                  {p.exercises.length} {p.exercises.length === 1 ? "lift" : "lifts"}
                </span>
                <span className="plan-card-name">{p.name}</span>
                {p.exercises.length > 0 ? (
                  <span className="plan-tags">
                    {p.exercises.map((ex) => (
                      <span key={ex} className="plan-tag">
                        {ex}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="muted small-text">No exercises yet.</span>
                )}
                <span className="plan-card-go">
                  {choosing ? "Start" : "Edit"} <Icon name="next" size={14} />
                </span>
              </button>
              {onCalendar && (
                <button
                  type="button"
                  className="ghost-button bordered plan-card-calendar"
                  onClick={() => onCalendar(p)}
                  aria-label={`Add ${p.name} to calendar`}
                >
                  <Icon name="calendar-plus" size={14} />
                  Calendar
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      {choosing && (
        <div className="choose-workout-actions">
          <button type="button" className="accent-button gym-plans-add" onClick={onAddEdit}>
            + Add/Edit workout plan
          </button>
          <button type="button" className="ghost-button bordered" onClick={() => onPick(null)}>
            Start without a plan
          </button>
        </div>
      )}

      {managing && (
        <PlanChooser
          title="Add or edit a plan"
          prompt={
            full
              ? `You have ${MAX_PLANS} plans, the most you can add. Pick one to edit.`
              : "Pick one to edit, or add a new one."
          }
          options={[
            ...(full ? [] : [{ id: NEW, label: "+ New plan" }]),
            ...plans.map((p) => ({ id: p.id, label: `Edit ${p.name}` })),
          ]}
          onPick={onManagePick}
          onClose={() => setManaging(false)}
        />
      )}
      {sheetPlan && (
        <PlanSheet
          key={sheetPlan.id ?? "new"}
          plan={sheetPlan}
          gym={gym}
          onSave={gymActions.savePlan}
          onDelete={gymActions.deletePlan}
          onAddExercise={gymActions.addExercise}
          onForgetExercise={gymActions.forgetLift}
          onClose={closeSheet}
        />
      )}
    </section>
  );
}

const NEW = "__new_plan__";
