import { useEffect, useRef, useState } from "react";
import { bestWeight, lastWeight, setNumber, setsToday } from "../lib/gym.js";
import GymWeek from "./GymWeek.jsx";
import RestTimer from "./RestTimer.jsx";
import Reveal from "./Reveal.jsx";
import LiftField, { OTHER, resolveLift, useLiftChoice } from "./LiftField.jsx";
import SuccessLabel, { useSuccess } from "./Success.jsx";
import { failFields, prPop } from "../lib/motion.js";

// Picked instead of a plan exercise to show the Lift dropdown.
const OTHER_EXERCISE = "__other_exercise__";

// Workout tab, top to bottom: Log a set beside the rest timer (stacked on phones), the
// "This week" card (GymWeek). Strength goals live on the Plans tab (and the top-bar ticker).
// With a plan (a session following one that has exercises), its exercises are big buttons
// in plan order, each with today's set count, and the weight starts at the last one logged.
// Logging a set always starts the rest timer. Without a plan exercise, the Lift dropdown
// starts on "Choose a lift" and the rest of the form slides in once a lift is chosen.
// After logging, Log set shows "✓ Logged" for a moment; a new best also pops a "PR" chip.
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
  // A new best for the lift just logged: the note gets a "PR" chip that pops once.
  const [pr, setPr] = useState(null);
  const prChip = useRef(null);
  // Log set turns into "✓ Logged" for a moment (it still logs the next set).
  const logged = useSuccess(900);
  // Log set failed: the fields get the red border until they change.
  const [badFields, setBadFields] = useState(false);
  const usingPlan = Boolean(planExercises) && picked !== OTHER_EXERCISE;
  // Two steps: Weight and Reps slide in once there's a lift to log (always with a plan
  // exercise picked) and stay open after logging and when switching lifts; then Log set and
  // the note slide in once both hold a number (0 included, for bodyweight lifts), and hide
  // again when either is empty or not a number.
  const open = usingPlan || logLift.choice !== "";
  const ready = open && setNumber(weight) !== null && setNumber(reps) !== null;

  function pick(exercise) {
    setPicked(exercise);
    if (exercise !== OTHER_EXERCISE) setWeight(String(lastWeight(logs, exercise) ?? ""));
  }

  function logSet(e) {
    e.preventDefault();
    // Enter in a field does nothing until Log set is showing.
    if (!ready) return;
    const lift = usingPlan ? picked : resolveLift(logLift, gym, e.currentTarget);
    if (!lift) return;
    const before = bestWeight(logs, lift);
    // The session's plan goes on the set, so History can group it into that workout.
    const ok = gymActions.addLog({ lift, weight, reps, ...(plan && { planId: plan.id, planName: plan.name }) });
    if (!ok) {
      setMessage("Enter a weight and reps first.");
      setPr(null);
      setBadFields(true);
      failFields([...e.currentTarget.querySelectorAll(".stepper-row input")]);
      return;
    }
    const isPr = Number(weight) > before;
    setMessage(isPr ? `New PR — ${lift} ${Number(weight)} lbs` : `Logged ${lift} ${weight} × ${reps}`);
    setPr(isPr ? Date.now() : null);
    logged.flash();
    // With a plan the weight stays as the last one logged; otherwise the form clears.
    if (!usingPlan) setWeight("");
    setReps("");
    if (!usingPlan && logLift.choice === OTHER) logLift.pick(lift);
    gymSession?.actions.afterSet?.();
  }

  // Pop the chip once per new PR (never on first paint: pr starts null).
  useEffect(() => {
    if (pr) prPop(prChip.current);
  }, [pr]);

  return (
    <div className="gym-workout">
      <div className="gym-focus">
        <form noValidate className="panel glow-panel log-form gym-log" onSubmit={logSet}>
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
          <Reveal open={open}>
            <div className="stepper-row">
              <label className="form-field">
                <span>Weight (lbs)</span>
                <input
                  className="text-input num"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={weight}
                  aria-invalid={(badFields && setNumber(weight) === null) || undefined}
                  onChange={(e) => {
                    setWeight(e.target.value);
                    setBadFields(false);
                  }}
                />
              </label>
              <label className="form-field">
                <span>Reps</span>
                <input
                  className="text-input num"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={reps}
                  aria-invalid={(badFields && setNumber(reps) === null) || undefined}
                  onChange={(e) => {
                    setReps(e.target.value);
                    setBadFields(false);
                  }}
                />
              </label>
            </div>
            {/* Stays open while "✓ Logged" shows, even though reps just cleared. */}
            <Reveal open={ready || logged.shown}>
              <button className="accent-button log-set-button" type="submit">
                <SuccessLabel shown={logged.shown} run={logged.run} label="Log set" done="Logged" />
              </button>
              <p className="muted small-text" role="status">
                {pr && (
                  <>
                    <span key={pr} ref={prChip} className="chip chip--good pr-chip">
                      PR
                    </span>{" "}
                  </>
                )}
                {message || "Sets are saved to today and start the rest timer."}
              </p>
            </Reveal>
          </Reveal>
        </form>
        {gymSession && <RestTimer session={gymSession.session} left={gymSession.left} actions={gymSession.actions} />}
      </div>
      <GymWeek gym={gym} todayIso={todayIso} gymActions={gymActions} />
    </div>
  );
}
