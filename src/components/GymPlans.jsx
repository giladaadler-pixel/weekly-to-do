import { useState } from "react";
import { MAX_PLANS } from "../lib/plans.js";
import Icon from "./Icons.jsx";
import PlanSheet from "./PlanSheet.jsx";
import PlanChooser from "./PlanChooser.jsx";

// "Choose your workout": the screen "Start gym session" opens, in place of the Gym tabs.
// "Your workout plans" as big cards (tapping one starts a session with it), or "No plans yet";
// then "+ Add/Edit workout plan", which asks which plan to edit or to add a new one (only
// under MAX_PLANS — anyone with more still sees them all), and "Start without a plan".
// Editing or deleting a plan leaves its logged sets alone (they keep the plan name).
// onPick(planId or null) starts the session; onBack cancels. onCalendar(plan) is optional.
export default function GymPlans({ gym, gymActions, onPick, onBack, onCalendar }) {
  // The plan open in the sheet: { id?, name, exercises }, or null.
  const [editing, setEditing] = useState(null);
  // The "which plan?" list for Add/Edit is open.
  const [managing, setManaging] = useState(false);
  const { plans } = gym;
  const full = plans.length >= MAX_PLANS;
  const newPlan = { name: "", exercises: [] };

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
        <button type="button" className="ghost-button bordered workout-back" onClick={onBack}>
          <Icon name="prev" size={16} /> Back
        </button>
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
              <button type="button" className="plan-card-pick" onClick={() => onPick(p.id)}>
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
                  Start <Icon name="next" size={14} />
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
      <div className="choose-workout-actions">
        <button type="button" className="accent-button gym-plans-add" onClick={onAddEdit}>
          + Add/Edit workout plan
        </button>
        <button type="button" className="ghost-button bordered" onClick={() => onPick(null)}>
          Start without a plan
        </button>
      </div>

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
      {editing && (
        <PlanSheet
          key={editing.id ?? "new"}
          plan={editing}
          gym={gym}
          onSave={gymActions.savePlan}
          onDelete={gymActions.deletePlan}
          onAddExercise={gymActions.addExercise}
          onForgetExercise={gymActions.forgetLift}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

const NEW = "__new_plan__";
