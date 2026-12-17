import { useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { dayLabel, formatShort } from "../lib/dates.js";
import { recordIds } from "../lib/gym.js";
import { groupWorkouts, loadView, saveView } from "../lib/workouts.js";
import Icon from "./Icons.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";


// The shared-element name the tapped card and the detail view swap.
const MORPH = "workout-morph";

// Runs a DOM change as a View Transition where the browser has one, else straight away.
// Returns the transition (or null).
function morph(update) {
  if (typeof document.startViewTransition !== "function") {
    update();
    return null;
  }
  return document.startViewTransition(() => flushSync(update));
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// History tab's workouts: one card per workout (a day's sets for one plan), newest first.
// Tapping a card shows its sets grouped by exercise, with Back to the list. The open
// workout is remembered (lib/workouts.js VIEW_KEY), like the gym tab.
// The tapped card grows into the detail view and Back shrinks it into the same card
// (View Transitions, shared element), and the list comes back at the same scroll spot.
export default function WorkoutHistory({ gym, gymActions }) {
  const [view, setView] = useState(() => loadView());
  // The card the detail shrinks back into (named for the transition), or "".
  const [returning, setReturning] = useState("");
  // The page's scroll position when a card was opened.
  const listScroll = useRef(null);
  const workouts = groupWorkouts(gym.logs, gym.plans);
  // A remembered workout that's gone (its sets were removed) opens the list.
  const open = workouts.find((w) => w.key === view);

  function show(key) {
    setView(key);
    saveView(key);
  }

  function openCard(key, card) {
    listScroll.current = window.scrollY;
    card.style.viewTransitionName = MORPH;
    const t = morph(() => {
      show(key);
      // The detail starts where the list did; bring its top into view if it's above.
      const panel = document.getElementById("gym-panel-history");
      const top = panel?.getBoundingClientRect().top ?? 0;
      if (top < 0) window.scrollTo(0, window.scrollY + top - 80);
    });
    t?.finished.finally(() => (card.style.viewTransitionName = ""));
  }

  function back() {
    const key = open?.key ?? "";
    const t = morph(() => {
      setReturning(key);
      show("");
      if (listScroll.current != null) window.scrollTo(0, listScroll.current);
    });
    if (t) t.finished.finally(() => setReturning(""));
    else setReturning("");
  }

  if (open) return <WorkoutDetail workout={open} logs={gym.logs} gymActions={gymActions} onBack={back} />;

  return (
    <section className="panel" aria-labelledby="workout-history">
      <h2 id="workout-history" className="kicker">
        Workout history
      </h2>
      {workouts.length === 0 && <p className="empty-text">No sets logged yet. Log your first set to start tracking.</p>}
      <ul className="workout-list">
        {workouts.map((w) => (
          <li key={w.key}>
            <button
              type="button"
              className="workout-card"
              style={returning === w.key ? { viewTransitionName: MORPH } : undefined}
              onClick={(e) => openCard(w.key, e.currentTarget)}
            >
              <span className="workout-card-top">
                <span className="workout-card-name">{w.name}</span>
                <span className="num muted small-text">
                  {dayLabel(w.date)} {formatShort(w.date)}
                </span>
              </span>
              <span className="num muted small-text">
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

// Each set's ✕ asks "Delete this set?" first.
function WorkoutDetail({ workout, logs, gymActions, onBack }) {
  const records = recordIds(logs);
  // The set waiting on "Delete this set?", or null.
  const [deleting, setDeleting] = useState(null);
  const cancelDelete = useCallback(() => setDeleting(null), []);
  return (
    <section className="panel workout-detail" style={{ viewTransitionName: MORPH }} aria-labelledby="workout-detail">
      <div className="workout-detail-head">
        <button type="button" className="ghost-button bordered workout-back" onClick={onBack}>
          <Icon name="prev" size={16} /> Back
        </button>
        <div>
          <h2 id="workout-detail" className="workout-detail-name">
            {workout.name}
          </h2>
          <span className="num muted small-text">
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
                <span className="num muted set-date">Set {i + 1}</span>
                <span className="num set-lift">
                  {l.weight} × {l.reps}
                </span>
                {records.has(l.id) && <span className="pr-tag num">PR</span>}
                <button
                  type="button"
                  className="square-button small set-delete"
                  onClick={() => setDeleting(l)}
                  aria-label={`Remove ${l.lift} ${l.weight} × ${l.reps}`}
                >
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}
      {deleting && (
        <ConfirmDialog
          title="Delete this set?"
          message={`${deleting.lift} ${deleting.weight} × ${deleting.reps}`}
          confirmLabel="Delete"
          danger
          onConfirm={() => {
            gymActions.removeLog(deleting.id);
            setDeleting(null);
          }}
          onCancel={cancelDelete}
        />
      )}
    </section>
  );
}
