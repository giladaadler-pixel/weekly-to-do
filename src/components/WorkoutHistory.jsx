import { useState } from "react";
import { dayLabel, formatShort } from "../lib/dates.js";
import { recordIds } from "../lib/gym.js";
import { groupWorkouts, loadView, saveView } from "../lib/workouts.js";
import Icon from "./Icons.jsx";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// History tab's workouts: one card per workout (a day's sets for one plan), newest first.
// Tapping a card shows its sets grouped by exercise, with Back to the list. The open
// workout is remembered (lib/workouts.js VIEW_KEY), like the gym tab.
export default function WorkoutHistory({ gym, gymActions }) {
  const [view, setView] = useState(() => loadView());
  const workouts = groupWorkouts(gym.logs, gym.plans);
  // A remembered workout that's gone (its sets were removed) opens the list.
  const open = workouts.find((w) => w.key === view);

  function show(key) {
    setView(key);
    saveView(key);
  }

  if (open) return <WorkoutDetail workout={open} logs={gym.logs} gymActions={gymActions} onBack={() => show("")} />;

  return (
    <section className="panel" aria-labelledby="workout-history">
      <h2 id="workout-history" className="kicker">
        Workout history
      </h2>
      {workouts.length === 0 && <p className="muted">No sets logged yet. Log your first set to start tracking.</p>}
      <ul className="workout-list">
        {workouts.map((w) => (
          <li key={w.key}>
            <button type="button" className="workout-card" onClick={() => show(w.key)}>
              <span className="workout-card-top">
                <span className="workout-card-name">{w.name}</span>
                <span className="mono muted small-text">
                  {dayLabel(w.date)} {formatShort(w.date)}
                </span>
              </span>
              <span className="mono muted small-text">
                {plural(w.exercises.length, "exercise")} · {plural(w.setCount, "set")} · {w.volume.toLocaleString()} lbs
              </span>
              <span className="workout-card-go" aria-hidden="true">
                <Icon name="next" size={16} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WorkoutDetail({ workout, logs, gymActions, onBack }) {
  const records = recordIds(logs);
  return (
    <section className="panel" aria-labelledby="workout-detail">
      <div className="workout-detail-head">
        <button type="button" className="ghost-button bordered workout-back" onClick={onBack}>
          <Icon name="prev" size={16} /> Back
        </button>
        <div>
          <h2 id="workout-detail" className="workout-detail-name">
            {workout.name}
          </h2>
          <span className="mono muted small-text">
            {dayLabel(workout.date)} {formatShort(workout.date)} · {plural(workout.setCount, "set")} ·{" "}
            {workout.volume.toLocaleString()} lbs
          </span>
        </div>
      </div>
      {workout.exercises.map((ex) => (
        <div key={ex.lift} className="workout-exercise">
          <h3 className="kicker">{ex.lift}</h3>
          <ol className="set-list">
            {ex.sets.map((l, i) => (
              <li key={l.id} className="set-row">
                <span className="mono muted set-date">Set {i + 1}</span>
                <span className="mono set-lift">
                  {l.weight} × {l.reps}
                </span>
                {records.has(l.id) && <span className="pr-tag mono">PR</span>}
                <button
                  className="square-button small"
                  onClick={() => gymActions.removeLog(l.id)}
                  aria-label={`Remove ${l.lift} ${l.weight} × ${l.reps}`}
                >
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
