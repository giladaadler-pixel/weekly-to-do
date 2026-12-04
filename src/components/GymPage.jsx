import { useState } from "react";
import { liftOptions } from "../lib/gym.js";
import GymTabs, { loadTab, saveTab } from "./GymTabs.jsx";
import GymWorkout from "./GymWorkout.jsx";
import GymPlans from "./GymPlans.jsx";
import GymHistory from "./GymHistory.jsx";
import CalendarSheet from "./CalendarSheet.jsx";

const TABS = [
  { id: "workout", label: "Workout" },
  { id: "history", label: "History" },
  { id: "plans", label: "Plans" },
];

// The Gym page: a header with the session button and "+ Add/Edit workout plan" (opens the
// Plans tab), then three tabs — Workout (log a set and the rest timer), History (strength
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
        {!choosing && (
          <div className="gym-header-actions">
            {gymSession && (
              <button
                type="button"
                className={active ? "ghost-button bordered" : "accent-button"}
                onClick={active ? onEnd : () => setChoosing(true)}
              >
                {active ? "End session" : "Start gym session"}
              </button>
            )}
            <button type="button" className="accent-button" onClick={() => changeTab("plans")}>
              + Add/Edit workout plan
            </button>
          </div>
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
          <GymTabs tabs={TABS} current={tab} onChange={changeTab} />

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
              />
            )}
            {tab === "history" && <GymHistory gym={gym} options={options} gymActions={gymActions} />}
            {tab === "plans" && (
              <GymPlans gym={gym} gymActions={gymActions} onCalendar={onAddEvent && setCalendarPlan} />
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
