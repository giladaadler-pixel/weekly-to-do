import { useState } from "react";
import { liftOptions } from "../lib/gym.js";
import GymTabs, { loadTab, saveTab } from "./GymTabs.jsx";
import GymWorkout from "./GymWorkout.jsx";
import GymPlans from "./GymPlans.jsx";
import GymHistory from "./GymHistory.jsx";
import CalendarSheet from "./CalendarSheet.jsx";
import { MAX_PLANS } from "../lib/plans.js";

const TABS = [
  { id: "workout", label: "Workout" },
  { id: "history", label: "History" },
  { id: "plans", label: "Plans" },
];

// The Gym page: a header with the session button, then three tabs (with a small button at
// the right of the tab row: "+ Add/Edit workout plan", which opens Plans, or on Plans
// "+ Add workout plan", which opens a new plan) — Workout (log a set and the rest timer), History (strength
// goals and past workouts) and Plans (add and edit plans; never starts a session). "Start gym session"
// swaps the tabs for "Choose your workout" (GymPlans): your plans, where you add and edit
// them; picking one starts the session on the Workout tab. Exercises are managed in the plan
// sheet. A remembered tab that no longer exists (the old Plans and Exercises tabs) opens Workout.
// Starting a session also shows the rest timer on the Week page.
// gymActions: { addLog({ lift, weight, reps, planId?, planName? }), removeLog(id), addLift({ lift, target, due }), removeLift(id),
//   addExercise(name), forgetLift(name), savePlan({ id?, name, exercises }), deletePlan(id) }
// gymSession: { session, left, actions } from useGymSession
// onToast(message): short messages ("Push day done — 9 sets", "Push day added to …").
// The Choose your workout screen isn't remembered: reopening the app shows the tabs.
// onAddEvent(fields): puts a plan on the Day calendar (see lib/schedule.js makeEvent).
export default function GymPage({ gym, todayIso, gymActions, gymSession, onToast, onAddEvent }) {
  const ids = TABS.map((t) => t.id);
  const [tab, setTab] = useState(() => loadTab(ids));
  const [choosing, setChoosing] = useState(false);
  // The Plans tab's new-plan sheet is open (from "+ Add workout plan").
  const [creating, setCreating] = useState(false);
  const onPlans = tab === "plans";
  const full = gym.plans.length >= MAX_PLANS;
  // The plan whose "Add to calendar" sheet is open, or null.
  const [calendarPlan, setCalendarPlan] = useState(null);
  const options = liftOptions(gym);
  const session = gymSession?.session;
  const active = Boolean(session?.active);
  // A session whose plan was deleted carries on as No plan.
  const plan = active ? (gym.plans.find((p) => p.id === session.planId) ?? null) : null;

  function changeTab(id) {
    setTab(id);
    saveTab(id);
  }

  function startWith(planId) {
    gymSession.actions.startSession(planId);
    setChoosing(false);
    changeTab("workout");
  }


  function onEnd() {
    const n = session.setsLogged;
    if (n > 0) onToast?.(`${plan ? plan.name : "Gym session"} done — ${n} ${n === 1 ? "set" : "sets"}`);
    gymSession.actions.endSession();
  }

  return (
    <main className="gym-page">
      <header className="page-header gym-header">
        <div>
          <span className="kicker">Training</span>
          <h1>Gym tracker</h1>
        </div>
        {/* On Workout the pill under the chart starts a session, so the header only shows End session. */}
        {gymSession && !choosing && (active || tab !== "workout") && (
          <button
            type="button"
            className={active ? "ghost-button bordered" : "accent-button"}
            onClick={active ? onEnd : () => setChoosing(true)}
          >
            {active ? "End session" : "Start gym session"}
          </button>
        )}
      </header>
      {active && (
        <p className="muted small-text gym-session-note">
          <strong className="accent">{plan ? `${plan.name} · session on` : "Session on"}</strong> — the rest timer
          also shows on your Week page.
        </p>
      )}

      {choosing ? (
        <GymPlans
          gym={gym}
          gymActions={gymActions}
          onPick={startWith}
          onBack={() => setChoosing(false)}
          onCalendar={onAddEvent && setCalendarPlan}
        />
      ) : (
        <>
          <div className="gym-tabs-row">
            <GymTabs tabs={TABS} current={tab} onChange={changeTab} />
            {/* On Plans it adds a plan (only under MAX_PLANS, with a note at the cap); elsewhere it opens Plans. */}
            <div className="gym-tabs-add-wrap">
              {/* Phones show "Max 7"; screen readers get the full note via #max-plans-note. */}
              {onPlans && full && (
                <>
                  <span className="muted small-text gym-max-note" aria-hidden="true">
                    <span className="label-full">Max {MAX_PLANS} plans</span>
                    <span className="label-short">Max {MAX_PLANS}</span>
                  </span>
                  <span id="max-plans-note" className="visually-hidden">
                    Max {MAX_PLANS} plans
                  </span>
                </>
              )}
              {/* Phones: on Plans a short "+ Add" (CSS); elsewhere the full label on two lines.
                  The aria-label is always the full one. */}
              <button
                type="button"
                className={`accent-button gym-tabs-add${onPlans ? "" : " gym-tabs-add--edit"}`}
                disabled={onPlans && full}
                aria-label={onPlans ? "+ Add workout plan" : "+ Add/Edit workout plan"}
                aria-describedby={onPlans && full ? "max-plans-note" : undefined}
                onClick={onPlans ? () => setCreating(true) : () => changeTab("plans")}
              >
                {onPlans ? (
                  <>
                    <span className="label-full">+ Add workout plan</span>
                    <span className="label-short" aria-hidden="true">
                      + Add
                    </span>
                  </>
                ) : (
                  // On phones the two halves stack into two lines.
                  <span className="label-full">
                    <span>+ Add/Edit</span> <span>workout plan</span>
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="gym-panel" role="tabpanel" id={`gym-panel-${tab}`} aria-labelledby={`gym-tab-${tab}`}>
            {tab === "workout" && (
              <GymWorkout
                key={plan?.id ?? "no-plan"}
                plan={plan}
                gym={gym}
                todayIso={todayIso}
                options={options}
                gymActions={gymActions}
                gymSession={gymSession}
                onStart={() => setChoosing(true)}
              />
            )}
            {tab === "history" && <GymHistory gym={gym} options={options} gymActions={gymActions} />}
            {tab === "plans" && (
              <GymPlans
                gym={gym}
                gymActions={gymActions}
                onCalendar={onAddEvent && setCalendarPlan}
                creating={creating}
                onCreateClose={() => setCreating(false)}
              />
            )}
          </div>
        </>
      )}
      {calendarPlan && (
        <CalendarSheet
          plan={calendarPlan}
          todayIso={todayIso}
          onAddEvent={onAddEvent}
          onToast={(m) => onToast?.(m)}
          onClose={() => setCalendarPlan(null)}
        />
      )}
    </main>
  );
}
