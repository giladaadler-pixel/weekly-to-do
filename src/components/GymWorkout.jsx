import { useEffect, useState } from "react";
import { weekDays, weekStart } from "../lib/dates.js";
import { bestWeight, lastWeight, setsToday, trainedOn } from "../lib/gym.js";
import RestTimer from "./RestTimer.jsx";
import LiftField, { OTHER, resolveLift, useLiftChoice } from "./LiftField.jsx";

// How long the fields take to slide in (matches .log-reveal in App.css).
const REVEAL_MS = 280;

// Picked instead of a plan exercise to show the Lift dropdown.
const OTHER_EXERCISE = "__other_exercise__";

// Workout tab: the small stats, then logging a set (the main focus) beside the rest timer.
// With a plan (a session following one that has exercises), its exercises are big buttons
// in plan order, each with today's set count, and the weight starts at the last one logged.
// Logging a set always starts the rest timer. Without a plan exercise, the Lift dropdown
// starts on "Choose a lift" and the rest of the form slides in once a lift is chosen.
export default function GymWorkout({ gym, todayIso, options, plan, gymActions, gymSession }) {
  const { logs } = gym;
  const planExercises = plan?.exercises.length ? plan.exercises : null;
  // No lift chosen at first: the form shows only the Lift dropdown until one is.
  const logLift = useLiftChoice("");
  const [chosen, setPicked] = useState(planExercises?.[0] ?? null);
  // If the plan was edited and the chosen exercise left it, fall back to the first one.
  const picked =
    planExercises && chosen !== OTHER_EXERCISE && !planExercises.includes(chosen) ? planExercises[0] : chosen;
  const [weight, setWeight] = useState(() => (picked ? String(lastWeight(logs, picked) ?? "") : ""));
  const [reps, setReps] = useState("");
  const [message, setMessage] = useState("");
  const usingPlan = Boolean(planExercises) && picked !== OTHER_EXERCISE;
  // Weight, reps, Log set and the note slide in once there's a lift to log (always with a plan
  // exercise picked). They stay open after logging and when switching lifts.
  const open = usingPlan || logLift.choice !== "";
  // Once the slide-in is done, stop clipping (so the button glow and focus rings show).
  const [settled, setSettled] = useState(open);
  useEffect(() => {
    if (!open) {
      setSettled(false);
      return undefined;
    }
    const t = setTimeout(() => setSettled(true), REVEAL_MS);
    return () => clearTimeout(t);
  }, [open]);

  function pick(exercise) {
    setPicked(exercise);
    if (exercise !== OTHER_EXERCISE) setWeight(String(lastWeight(logs, exercise) ?? ""));
  }

  const sessions = weekDays(weekStart(todayIso)).filter((d) => trainedOn(logs, d)).length;
  const bestBench = bestWeight(logs, "Bench press");

  function logSet(e) {
    e.preventDefault();
    const lift = usingPlan ? picked : resolveLift(logLift, gym, e.currentTarget);
    if (!lift) return;
    const before = bestWeight(logs, lift);
    // The session's plan goes on the set, so History can group it into that workout.
    const ok = gymActions.addLog({ lift, weight, reps, ...(plan && { planId: plan.id, planName: plan.name }) });
    if (!ok) {
      setMessage("Enter a weight and reps first.");
      return;
    }
    setMessage(
      Number(weight) > before ? `New PR — ${lift} ${Number(weight)} lbs` : `Logged ${lift} ${weight} × ${reps}`,
    );
    // With a plan the weight stays as the last one logged; otherwise the form clears.
    if (!usingPlan) setWeight("");
    setReps("");
    if (!usingPlan && logLift.choice === OTHER) logLift.pick(lift);
    gymSession?.actions.afterSet?.();
  }

  return (
    <>
      <div className="stat-row">
        <div className="stat-mini">
          <span className="kicker">Sessions this week</span>
          <span className="stat-value accent mono">{sessions}</span>
        </div>
        <div className="stat-mini">
          <span className="kicker">Best bench</span>
          <span className="stat-value mono">{bestBench ? `${bestBench} lbs` : "—"}</span>
        </div>
        <div className="stat-mini">
          <span className="kicker">Sets logged</span>
          <span className="stat-value mono">{logs.length}</span>
        </div>
      </div>

      <div className="gym-focus">
        <form className="panel glow-panel log-form gym-log" onSubmit={logSet}>
          <h2 className="gym-log-title">Log a set</h2>
          {planExercises && (
            <div className="plan-exercises" role="group" aria-label={`${plan.name} exercises`}>
              {planExercises.map((ex) => {
                const n = setsToday(logs, ex, todayIso);
                return (
                  <button
                    key={ex}
                    type="button"
                    className="plan-exercise"
                    aria-pressed={picked === ex}
                    onClick={() => pick(ex)}
                  >
                    {ex} <span className="muted">· {n} {n === 1 ? "set" : "sets"}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="plan-exercise"
                aria-pressed={picked === OTHER_EXERCISE}
                onClick={() => pick(OTHER_EXERCISE)}
              >
                Other exercise…
              </button>
            </div>
          )}
          {!usingPlan && <LiftField field={logLift} options={options} placeholder="Choose a lift" />}
          {/* Closed, it's inert: nothing inside can be focused or reached by Tab. */}
          <div className={`log-reveal${open ? " is-open" : ""}${open && settled ? " is-settled" : ""}`} inert={open ? undefined : ""}>
            <div className="log-reveal-inner">
              <div className="stepper-row">
                <label className="form-field">
                  <span>Weight (lbs)</span>
                  <input
                    className="text-input mono"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span>Reps</span>
                  <input
                    className="text-input mono"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={reps}
                    onChange={(e) => setReps(e.target.value)}
                  />
                </label>
              </div>
              <button className="accent-button" type="submit">
                Log set
              </button>
              <p className="muted small-text" role="status">
                {message || "Sets are saved to today and start the rest timer."}
              </p>
            </div>
          </div>
        </form>
        {gymSession && <RestTimer session={gymSession.session} left={gymSession.left} actions={gymSession.actions} />}
      </div>
    </>
  );
}
