// Workouts for the Gym History tab: sets grouped by day and plan.
// A set logged during a session that follows a plan carries planId and planName (the name
// when it was logged, kept in case the plan is renamed or deleted). Older sets have neither.

export const NO_PLAN = "Workout";

// The plan an old set (one without planId) most likely belonged to: the only plan whose
// exercises include every lift logged without a plan that day. null if none or several fit.
function guessPlan(lifts, plans) {
  const fits = plans.filter((p) => {
    const names = p.exercises.map((e) => e.toLowerCase());
    return lifts.every((l) => names.includes(l.toLowerCase()));
  });
  return fits.length === 1 ? fits[0] : null;
}

// [{ key, date, planId, name, sets: [log], exercises: [{ lift, sets: [log] }], setCount, volume }],
// newest first. Sets keep the order they were logged; exercises are in order of their first set.
// The name is the one saved on the sets (so renaming or deleting a plan doesn't change past
// workouts), else the plan's name (old sets matched to a plan), else "Workout".
export function groupWorkouts(logs, plans = []) {
  const byKey = new Map();
  const unplannedLifts = new Map();
  for (const log of logs) {
    if (!log.planId) unplannedLifts.set(log.date, [...(unplannedLifts.get(log.date) ?? []), log.lift]);
  }
  const guesses = new Map([...unplannedLifts].map(([date, lifts]) => [date, guessPlan(lifts, plans)]));

  logs.forEach((log, index) => {
    const planId = log.planId || guesses.get(log.date)?.id || null;
    const key = `${log.date}|${planId ?? ""}`;
    let w = byKey.get(key);
    if (!w) {
      w = { key, date: log.date, planId, savedName: "", sets: [], last: index };
      byKey.set(key, w);
    }
    w.sets.push(log);
    w.last = index;
    if (log.planName) w.savedName = log.planName;
  });

  return [...byKey.values()]
    .sort((a, b) => (a.date === b.date ? b.last - a.last : a.date < b.date ? 1 : -1))
    .map(({ key, date, planId, savedName, sets }) => {
      const plan = planId ? plans.find((p) => p.id === planId) : null;
      const exercises = [];
      for (const s of sets) {
        let ex = exercises.find((e) => e.lift === s.lift);
        if (!ex) exercises.push((ex = { lift: s.lift, sets: [] }));
        ex.sets.push(s);
      }
      return {
        key,
        date,
        planId,
        name: savedName || plan?.name || NO_PLAN,
        sets,
        exercises,
        setCount: sets.length,
        volume: sets.reduce((sum, s) => sum + s.weight * s.reps, 0),
      };
    });
}

// The open History view: "" for the list, or a workout's key. Its own key, like the gym tab.
export const VIEW_KEY = "weekly-to-do:gym-history-view";

export function loadView(storage) {
  try {
    return (storage ?? window.localStorage).getItem(VIEW_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveView(key, storage) {
  try {
    storage ??= window.localStorage;
    if (key) storage.setItem(VIEW_KEY, key);
    else storage.removeItem(VIEW_KEY);
  } catch {
    // Storage blocked: History just opens on the list next time.
  }
}
