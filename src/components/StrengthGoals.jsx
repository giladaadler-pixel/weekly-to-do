import { useState } from "react";
import { formatShort } from "../lib/dates.js";
import { bestWeight, goalProgress } from "../lib/gym.js";
import Icon from "./Icons.jsx";
import LiftField, { OTHER, resolveLift, useLiftChoice } from "./LiftField.jsx";
import Reveal from "./Reveal.jsx";

// Strength goals on the Workout tab: a small row ("Strength goals", how many, ›) that slides
// open to show the goals (with progress) and the add-goal form, and slides shut again.
// Starts closed every time the tab opens.
export default function StrengthGoals({ gym, options, gymActions }) {
  const [open, setOpen] = useState(false);
  const goalLift = useLiftChoice();
  const [target, setTarget] = useState("");
  const [due, setDue] = useState("");
  const { logs, lifts } = gym;

  function addGoal(e) {
    e.preventDefault();
    const lift = resolveLift(goalLift, gym, e.currentTarget);
    if (!lift) return;
    if (gymActions.addLift({ lift, target, due })) {
      setTarget("");
      setDue("");
      if (goalLift.choice === OTHER) goalLift.pick(lift);
    }
  }

  return (
    <section className={`panel strength-goals${open ? " is-open" : ""}`} aria-labelledby="lift-goals">
      <button
        type="button"
        className="strength-goals-toggle"
        aria-expanded={open}
        aria-controls="strength-goals-body"
        onClick={() => setOpen((o) => !o)}
      >
        <h2 id="lift-goals" className="strength-goals-title">
          Strength goals
        </h2>
        <span className="chip chip--low strength-goals-count">{lifts.length}</span>
        <span className="strength-goals-arrow" aria-hidden="true">
          <Icon name="next" size={16} />
        </span>
      </button>
      <Reveal open={open}>
        <div id="strength-goals-body" className="strength-goals-body">
          {lifts.length === 0 && <p className="empty-text">Add a target below — like bench press 225.</p>}
          {lifts.map((g) => {
            const best = bestWeight(logs, g.lift);
            const pct = goalProgress(logs, g);
            return (
              <div key={g.id} className="lift-goal">
                <div className="lift-goal-head">
                  <span className="lift-goal-name">
                    {g.lift} {g.target}
                  </span>
                  {g.due && <span className="num muted small-text">Due {formatShort(g.due)}</span>}
                  <span className="num accent lift-goal-pct">{pct}%</span>
                  <button
                    className="square-button small"
                    onClick={() => gymActions.removeLift(g.id)}
                    aria-label={`Remove goal ${g.lift} ${g.target}`}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
                <div className="meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <span className="num muted small-text">
                  {best
                    ? `Best ${best} / ${g.target} lbs`
                    : `No ${g.lift.toLowerCase()} sets yet · target ${g.target} lbs`}
                </span>
              </div>
            );
          })}
          <form className="goal-form" onSubmit={addGoal}>
            <LiftField field={goalLift} options={options} />
            <label className="form-field">
              <span>Target lbs</span>
              <input
                className="text-input"
                type="number"
                inputMode="decimal"
                min="1"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>Due date</span>
              <input className="text-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </label>
            <button className="accent-button goal-form-add" type="submit">
              + Add goal
            </button>
          </form>
        </div>
      </Reveal>
    </section>
  );
}
