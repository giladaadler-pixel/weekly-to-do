import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { todayISO, weekStart, addDays } from "./lib/dates.js";
import { loadState, saveState, trySaveState } from "./lib/storage.js";
import { makeTask, updateTask, deleteTask, editText, moveTask } from "./lib/tasks.js";
import {
  makeRepeat,
  toggleDoneOn,
  makeUpOne,
  clearAll,
  deleteOne,
  deleteFuture,
  activeRepeats,
} from "./lib/repeats.js";
import { makeGoal, updateGoal, setGoalDone, makeGoalRepeat, deleteGoalAndRepeats } from "./lib/goals.js";
import WeekView from "./components/WeekView.jsx";
import { weekStats } from "./lib/stats.js";
import TopBar from "./components/TopBar.jsx";
import AccomplishmentsPage from "./components/AccomplishmentsPage.jsx";
import BottomNav from "./components/BottomNav.jsx";
import SettingsMenu from "./components/SettingsMenu.jsx";
import ProfileButton from "./components/ProfileButton.jsx";
import GoalsTicker from "./components/GoalsTicker.jsx";
import { profilePhoto, withProfilePhoto, photoFromFile } from "./lib/profile.js";
import ConfirmDialog from "./components/ConfirmDialog.jsx";
import { exportBackup, parseBackup, backupFileName } from "./lib/backup.js";
import { downloadFile } from "./lib/download.js";
import { makeNote, editNote, deleteNote } from "./lib/notes.js";
import NotesPage from "./components/NotesPage.jsx";
import ReminderModal from "./components/ReminderModal.jsx";
import WidgetModal from "./components/WidgetModal.jsx";
import { todayCounts } from "./lib/today.js";
import { updateBadge } from "./lib/badge.js";
import { makeEvent, deleteEvent, setReminder, dueReminders, reminderMessage } from "./lib/schedule.js";
import { loadFired, saveFired, askNotificationPermission, showSystemNotification } from "./lib/eventAlerts.js";
import { playRestOver } from "./lib/restAlert.js";
import EventAlert from "./components/EventAlert.jsx";
import { gymOf, makeLog, makeLiftGoal, rememberLift } from "./lib/gym.js";
import { makePlan, updatePlan, deletePlan, addedExercises } from "./lib/plans.js";
import DayPage from "./components/DayPage.jsx";
import GymPage from "./components/GymPage.jsx";
import RestTimer from "./components/RestTimer.jsx";
import useGymSession from "./lib/useGymSession.js";
import Toast from "./components/Toast.jsx";
import { streak } from "./lib/streaks.js";

const PHONE_QUERY = "(max-width: 700px)";

// True on screens 700px wide or narrower. Follows the window as it resizes.
function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia?.(PHONE_QUERY).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(PHONE_QUERY);
    if (!query) return;
    const update = () => setIsPhone(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isPhone;
}

// Today's unfinished tasks: the number on the home-screen icon.
function unfinishedToday(state, iso) {
  const { done, total } = todayCounts(state, iso);
  return total - done;
}

// "unsupported" | "default" | "granted" | "denied"
function notificationPermission() {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

export default function App() {
  const [state, setState] = useState(() => loadState());
  // Re-render when the app comes back into view, so "today" is right after midnight.
  const [, setShownAt] = useState(0);
  const todayIso = todayISO();
  const stateRef = useRef(state);
  stateRef.current = state;
  const [badgePermission, setBadgePermission] = useState(notificationPermission);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  // { id, message } for the toast at the bottom, or null. Not saved.
  const [toast, setToast] = useState(null);
  // The Sunday of the week being viewed. Not saved: the app always opens on this week.
  const [viewWeek, setViewWeek] = useState(() => weekStart(todayIso));
  // "week" | "day" | "gym" | "accomplishments" | "notes". Not saved: the app always opens on Gym.
  const [page, setPage] = useState("gym");
  // Gym session + rest timer (own storage key, not the main saved data).
  const gymSession = useGymSession();
  // Notes page selection: a goal id, "general", or null for its default. Not saved.
  const [notesSelected, setNotesSelected] = useState(null);
  // The date shown on the day (hourly schedule) page. Not saved.
  const [dayDate, setDayDate] = useState(todayIso);
  const isPhone = useIsPhone();
  // Choose your workout is showing on the Gym page (the bottom bar's Start opens it). Not saved.
  const [choosingWorkout, setChoosingWorkout] = useState(false);
  // The "End session?" question is showing. Not saved.
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  // Calendar reminders showing in the app right now: [{ key, message }]. Not saved.
  const [eventAlerts, setEventAlerts] = useState([]);

  useEffect(() => {
    updateBadge(unfinishedToday(state, todayIso));
  }, [state, todayIso]);

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== "visible") return;
      setShownAt(Date.now());
      updateBadge(unfinishedToday(stateRef.current, todayISO()));
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Re-render just after midnight too, so past days grey out while the app stays open.
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(() => setShownAt(Date.now()), midnight - now + 1000);
    return () => clearTimeout(timer);
  }, [todayIso]);

  // 🔔 Enable badge: iPhone only shows badges once notifications are allowed.
  async function enableBadge() {
    try {
      const permission = await Notification.requestPermission();
      setBadgePermission(permission);
      if (permission === "granted") updateBadge(unfinishedToday(stateRef.current, todayISO()));
    } catch {
      setBadgePermission(notificationPermission());
    }
  }

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Calendar reminders: every 15 seconds, and whenever the app comes back into view, look
  // for events whose "Notify me" time has come. Each shows once: a phone/computer
  // notification (if allowed), a beep, and a banner in the app.
  useEffect(() => {
    const fired = loadFired();
    function check() {
      const due = dueReminders(stateRef.current.events ?? [], new Date(), fired);
      if (!due.length) return;
      for (const alert of due) {
        fired.add(alert.key);
        const message = reminderMessage(alert);
        showSystemNotification(alert.event.title, message, alert.key);
        setEventAlerts((list) => [...list.filter((a) => a.key !== alert.key), { key: alert.key, message }]);
      }
      playRestOver(2);
      saveFired(fired);
    }
    check();
    const timer = setInterval(check, 15 * 1000);
    function onVisible() {
      if (document.visibilityState === "visible") check();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // First time an event gets a reminder, ask to allow notifications (needs the tap).
  function askForEventNotifications(reminder) {
    if (reminder === null || reminder === undefined) return;
    askNotificationPermission().then((permission) => {
      if (permission !== "unsupported") setBadgePermission(permission);
      if (permission === "denied") showToast("Notifications are blocked — you'll only see reminders inside the app");
    });
  }

  const closeToast = useCallback(() => setToast(null), []);

  function showToast(message) {
    setToast({ id: Date.now(), message });
  }

  function downloadBackup() {
    downloadFile(exportBackup(state), backupFileName(todayIso), "application/json");
    showToast("Backup downloaded");
  }

  async function importBackup(file) {
    const backup = parseBackup(await file.text());
    if (!backup) {
      showToast("That file isn't a Weekly To-Do backup");
      return;
    }
    if (window.confirm("Replace everything on this device with this backup?")) {
      setState(backup);
      showToast("Backup restored");
    }
  }

  // Profile photo: shrink the picked image, then save it right away. If it doesn't fit in
  // storage, say so and keep the previous photo.
  function saveProfilePhoto(photo, failMessage) {
    const next = withProfilePhoto(stateRef.current, photo);
    if (!trySaveState(next)) {
      showToast(failMessage);
      return;
    }
    setState(next);
  }

  async function pickProfilePhoto(file) {
    let photo;
    try {
      photo = await photoFromFile(file);
    } catch {
      showToast("Couldn't read that photo — try another one");
      return;
    }
    saveProfilePhoto(photo, "Couldn't save the photo — storage is full");
  }

  function setTasks(change) {
    setState((s) => ({ ...s, tasks: change(s.tasks) }));
  }

  function setRepeat(id, change) {
    setState((s) => ({ ...s, repeats: s.repeats.map((r) => (r.id === id ? change(r) : r)) }));
  }

  const taskActions = {
    // With days picked, adds a repeating task starting on this date instead.
    add: (text, date, priority, days = []) => {
      if (days.length > 0) {
        const repeat = makeRepeat({ text, days, priority, startDate: date });
        if (repeat) setState((s) => ({ ...s, repeats: [...s.repeats, repeat] }));
        return;
      }
      const task = makeTask(text, date, priority);
      if (task) setTasks((tasks) => [...tasks, task]);
    },
    toggle: (id, done) => setTasks((tasks) => updateTask(tasks, id, { done })),
    setPriority: (id, priority) => setTasks((tasks) => updateTask(tasks, id, { priority })),
    edit: (id, text) => setTasks((tasks) => editText(tasks, id, text)),
    move: (id, date) => setTasks((tasks) => moveTask(tasks, id, date)),
    remove: (id) => setTasks((tasks) => deleteTask(tasks, id)),
  };

  const repeatActions = {
    toggle: (id, date) => setRepeat(id, (r) => toggleDoneOn(r, date)),
    setPriority: (id, priority) => setRepeat(id, (r) => ({ ...r, priority })),
    edit: (id, text) => setRepeat(id, (r) => (text.trim() ? { ...r, text: text.trim() } : r)),
    deleteOne: (id, date) => setRepeat(id, (r) => deleteOne(r, date)),
    deleteFuture: (id, date) => setRepeat(id, (r) => deleteFuture(r, date)),
    makeUp: (id) => setRepeat(id, (r) => makeUpOne(r, todayIso)),
    clearAll: (id) => setRepeat(id, (r) => clearAll(r, todayIso)),
  };

  function setGoals(change) {
    setState((s) => ({ ...s, goals: change(s.goals) }));
  }

  const goalActions = {
    // fields.days ("Show on days") also adds a 🎯 repeat for the goal.
    create: ({ days = [], ...fields }) => {
      const goal = makeGoal(fields, todayIso);
      if (!goal) return;
      const repeat = makeGoalRepeat(goal, days, todayIso);
      setState((s) => ({
        ...s,
        goals: [...s.goals, goal],
        repeats: repeat ? [...s.repeats, repeat] : s.repeats,
      }));
    },
    update: (id, changes) => setGoals((goals) => updateGoal(goals, id, changes)),
    setDone: (id, done) => setGoals((goals) => setGoalDone(goals, id, done)),
    replace: (goal) => setGoals((goals) => updateGoal(goals, goal.id, goal)),
    remove: (id) => setState((s) => deleteGoalAndRepeats(s, id)),
    openNotes: (id) => openNotes(id),
  };

  function openNotes(goalId) {
    setNotesSelected(goalId);
    setPage("notes");
  }

  function setNotes(change) {
    setState((s) => ({ ...s, notes: change(s.notes) }));
  }

  const noteActions = {
    add: (text, goalId) => {
      const note = makeNote(text, goalId, todayIso);
      if (note) setNotes((notes) => [...notes, note]);
    },
    edit: (id, text) => setNotes((notes) => editNote(notes, id, text)),
    remove: (id) => setNotes((notes) => deleteNote(notes, id)),
  };

  function openDay(date) {
    setDayDate(date);
    setPage("day");
  }

  const eventActions = {
    add: (fields) => {
      const event = makeEvent(fields);
      if (event) setState((s) => ({ ...s, events: [...(s.events ?? []), event] }));
      if (event) askForEventNotifications(event.reminder);
    },
    remove: (id) => setState((s) => ({ ...s, events: deleteEvent(s.events ?? [], id) })),
    setReminder: (id, reminder) => {
      setState((s) => ({ ...s, events: setReminder(s.events ?? [], id, reminder) }));
      askForEventNotifications(reminder);
    },
  };

  function setGym(change) {
    setState((s) => ({ ...s, gym: change(gymOf(s)) }));
  }

  // addLog and addLift return false when the input isn't valid, so the page can say so.
  const gymActions = {
    addLog: (fields) => {
      const log = makeLog({ ...fields, date: todayIso });
      if (!log) return false;
      setGym((g) => ({ ...g, logs: [...g.logs, log], customLifts: rememberLift(g.customLifts, log.lift) }));
      return true;
    },
    removeLog: (id) => setGym((g) => ({ ...g, logs: g.logs.filter((l) => l.id !== id) })),
    addLift: (fields) => {
      const goal = makeLiftGoal(fields);
      if (!goal) return false;
      setGym((g) => ({ ...g, lifts: [...g.lifts, goal], customLifts: rememberLift(g.customLifts, goal.lift) }));
      return true;
    },
    removeLift: (id) => setGym((g) => ({ ...g, lifts: g.lifts.filter((l) => l.id !== id) })),
    addExercise: (name) => setGym((g) => ({ ...g, customLifts: rememberLift(g.customLifts, name) })),
    // Saves a new plan ({ name, exercises }) or an edited one ({ id, name, exercises }).
    // Returns false for a blank name on a new plan. Exercises newly put in the plan (like a
    // tapped suggestion) join your exercise list; ones already in it are left alone, so
    // one you removed from your list stays removed.
    savePlan: ({ id, name, exercises }) => {
      const remember = (g, before) => addedExercises(before, exercises).reduce(rememberLift, g.customLifts);
      if (id) {
        setGym((g) => {
          const before = g.plans.find((p) => p.id === id)?.exercises ?? [];
          return { ...g, plans: updatePlan(g.plans, id, { name, exercises }), customLifts: remember(g, before) };
        });
        return true;
      }
      const plan = makePlan(name, exercises);
      if (!plan) return false;
      setGym((g) => ({ ...g, plans: [...g.plans, plan], customLifts: remember(g, []) }));
      return true;
    },
    deletePlan: (id) => setGym((g) => ({ ...g, plans: deletePlan(g.plans, id) })),
    // Only takes it out of the dropdowns; its sets, goals and plans stay.
    forgetLift: (name) => setGym((g) => ({ ...g, customLifts: g.customLifts.filter((l) => l !== name) })),
  };

  // From the bottom bar, Notes opens on its default selection. Leaving a page closes Choose
  // your workout, as it always has (it isn't remembered).
  function goToPage(next) {
    if (next === "notes") setNotesSelected(null);
    if (next !== page) setChoosingWorkout(false);
    setPage(next);
  }

  // Bottom bar Start, from any page: the Gym page's Choose your workout (picking a plan starts it).
  function startWorkout() {
    setChoosingWorkout(true);
    setPage("gym");
  }

  // After "End session?" → End: a toast with the sets logged (if any), then the session ends.
  // A session whose plan was deleted counts as No plan.
  function endWorkout() {
    const { session } = gymSession;
    const plan = gymOf(stateRef.current).plans.find((p) => p.id === session.planId);
    const n = session.setsLogged;
    if (n > 0) showToast(`${plan ? plan.name : "Gym session"} done — ${n} ${n === 1 ? "set" : "sets"}`);
    gymSession.actions.endSession();
    setConfirmingEnd(false);
  }
  const cancelEnd = useCallback(() => setConfirmingEnd(false), []);

  return (
    <>
      {page === "day" ? (
        <DayPage
          date={dayDate}
          todayIso={todayIso}
          tasks={state.tasks}
          repeats={activeRepeats(state.repeats, state.goals)}
          events={state.events ?? []}
          streakDays={streak(state, todayIso)}
          taskActions={taskActions}
          repeatActions={repeatActions}
          eventActions={eventActions}
          onDate={setDayDate}
          onBack={() => {
            setViewWeek(weekStart(dayDate));
            setPage("week");
          }}
        />
      ) : page === "gym" ? (
        <GymPage
          gym={gymOf(state)}
          todayIso={todayIso}
          gymActions={gymActions}
          gymSession={gymSession}
          onToast={showToast}
          onAddEvent={eventActions.add}
          choosing={choosingWorkout}
          onChoosing={setChoosingWorkout}
        />
      ) : page === "notes" ? (
        <NotesPage
          goals={state.goals}
          notes={state.notes}
          selected={notesSelected}
          onSelect={setNotesSelected}
          noteActions={noteActions}
          isPhone={isPhone}
        />
      ) : page === "accomplishments" ? (
        <AccomplishmentsPage
          goals={state.goals}
          notes={state.notes}
          onMarkNotDone={(id) => goalActions.setDone(id, false)}
          onOpenNotes={openNotes}
        />
      ) : (
        <WeekView
          weekStartIso={viewWeek}
          todayIso={todayIso}
          tasks={state.tasks}
          repeats={activeRepeats(state.repeats, state.goals)}
          goals={state.goals}
          notes={state.notes}
          taskActions={taskActions}
          repeatActions={repeatActions}
          goalActions={goalActions}
          onOpenDay={openDay}
          controls={
            <TopBar
              page={page}
              viewWeek={viewWeek}
              onPrev={() => setViewWeek((w) => addDays(w, -7))}
              onNext={() => setViewWeek((w) => addDays(w, 7))}
              onToday={() => setViewWeek(weekStart(todayIso))}
              isCurrentWeek={viewWeek === weekStart(todayIso)}
              stats={weekStats(state, viewWeek)}
            />
          }
          banner={
            gymSession.session.active && (
              <RestTimer
                compact
                title={gymOf(state).plans.find((p) => p.id === gymSession.session.planId)?.name}
                session={gymSession.session}
                left={gymSession.left}
                actions={gymSession.actions}
                onOpenGym={() => goToPage("gym")}
              />
            )
          }
        />
      )}
      <SettingsMenu
        onExport={downloadBackup}
        onImport={importBackup}
        onReminder={() => setReminderOpen(true)}
        onWidget={() => setWidgetOpen(true)}
        onEnableBadge={enableBadge}
        badgePermission={badgePermission}
        reminderTime={state.settings.reminderTime}
      />
      <GoalsTicker goals={gymOf(state).lifts} />
      <ProfileButton
        photo={profilePhoto(state)}
        onPick={pickProfilePhoto}
        onRemove={() => saveProfilePhoto(null, "Couldn't remove the photo — storage is full")}
      />
      <BottomNav
        page={page}
        onPage={goToPage}
        sessionActive={gymSession.session.active}
        onStart={startWorkout}
        onEnd={() => setConfirmingEnd(true)}
      />
      {confirmingEnd && (
        <ConfirmDialog
          title="End session?"
          message="Your logged sets stay saved."
          confirmLabel="End"
          onConfirm={endWorkout}
          onCancel={cancelEnd}
        />
      )}
      {reminderOpen && (
        <ReminderModal
          time={state.settings.reminderTime}
          todayIso={todayIso}
          standalone={Boolean(window.navigator.standalone)}
          onSave={(reminderTime) => setState((s) => ({ ...s, settings: { ...s.settings, reminderTime } }))}
          onClose={() => setReminderOpen(false)}
        />
      )}
      {widgetOpen && <WidgetModal onClose={() => setWidgetOpen(false)} />}
      {eventAlerts.length > 0 && (
        <div className="event-alerts" aria-label="Event reminders">
          {eventAlerts.map((a) => (
            <EventAlert
              key={a.key}
              message={a.message}
              onClose={() => setEventAlerts((list) => list.filter((x) => x.key !== a.key))}
            />
          ))}
        </div>
      )}
      {toast && <Toast key={toast.id} message={toast.message} onDone={closeToast} />}
    </>
  );
}
