import { addDays, weekDays, weekStart } from "./dates.js";
import { groupWorkouts } from "./workouts.js";

// The numbers on the Gym Workout tab's "this week" view, all from saved sets and plans.
// The week is Sunday to Saturday, like the rest of the app.

export const BENCH = "Bench press";

// How this week compares with last week: "up", "steady" (within 10%), "down", or null when
// both are 0 (nothing to compare).
export function trend(now, before) {
  if (now === 0 && before === 0) return null;
  if (before === 0) return "up";
  const ratio = now / before;
  if (ratio > 1.1) return "up";
  if (ratio < 0.9) return "down";
  return "steady";
}

const volumeOf = (logs) => logs.reduce((sum, l) => sum + l.weight * l.reps, 0);
const heaviest = (logs) => logs.reduce((best, l) => Math.max(best, l.weight), 0);

// {
//   days: [{ date, sets, letter }] Sun–Sat (letter: first letter of that day's workout —
//   its plan name, or "W" for a workout without one; "" on a rest day),
//   sessions (days with a set), lastSessions, sets, lastSets,
//   volume, lastVolume, bestBench (all-time, 0 if none), benchPR (set this week),
//   donePlanIds: Set of plans done this week (as History groups them).
// }
export function weekSummary(logs, plans, todayIso) {
  const start = weekStart(todayIso);
  const dates = weekDays(start);
  const lastDates = weekDays(addDays(start, -7));
  const thisWeek = logs.filter((l) => dates.includes(l.date));
  const lastWeek = logs.filter((l) => lastDates.includes(l.date));
  const workouts = groupWorkouts(logs, plans).filter((w) => dates.includes(w.date));
  const days = dates.map((date) => {
    // groupWorkouts is newest first, so the last one that day is the first workout.
    const first = workouts.filter((w) => w.date === date).at(-1);
    return {
      date,
      sets: thisWeek.filter((l) => l.date === date).length,
      letter: first ? first.name.trim().charAt(0).toUpperCase() : "",
    };
  });

  const bench = logs.filter((l) => l.lift === BENCH);
  const bestBench = heaviest(bench);
  const bestBefore = heaviest(bench.filter((l) => l.date < start));
  const benchPR = bestBench > bestBefore && thisWeek.some((l) => l.lift === BENCH && l.weight === bestBench);

  const donePlanIds = new Set(workouts.filter((w) => w.planId).map((w) => w.planId));

  return {
    days,
    sessions: days.filter((d) => d.sets > 0).length,
    lastSessions: new Set(lastWeek.map((l) => l.date)).size,
    sets: thisWeek.length,
    lastSets: lastWeek.length,
    volume: volumeOf(thisWeek),
    lastVolume: volumeOf(lastWeek),
    bestBench,
    benchPR,
    donePlanIds,
  };
}

// Big numbers stay short enough for a phone tile: 9,850 · 12.5k · 1.2M.
export function shortNumber(n) {
  if (n >= 1_000_000) return `${Math.round(n / 100_000) / 10}M`;
  if (n >= 10_000) return `${Math.round(n / 100) / 10}k`;
  return Math.round(n).toLocaleString("en-US");
}
