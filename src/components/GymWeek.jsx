import { forwardRef, useEffect, useRef, useState } from "react";
import { countUp, prPop } from "../lib/motion.js";
import { dayLabel } from "../lib/dates.js";
import { shortNumber, trend, weekSummary } from "../lib/gymWeek.js";
import PlanSheet from "./PlanSheet.jsx";

const DAY_NAMES = { Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };
const TREND_CHIP = { up: ["Up", "good"], steady: ["Steady", "ok"], down: ["Down", "low"] };

const Chip = forwardRef(function Chip({ tone, children }, ref) {
  return (
    <span ref={ref} className={`chip chip--${tone}`}>
      {children}
    </span>
  );
});

function Tile({ value, unit, label, chip }) {
  return (
    <div className="gym-tile">
      <span className="gym-tile-value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
      <span className="gym-tile-label">{label}</span>
      {chip}
    </div>
  );
}

// How this week compares with last week. Nothing to compare (both 0): no chip. Nothing yet
// this week but something last week: a gray "vs X last week" instead of "Down".
// show(n) formats the number for the chip.
export function trendChip(now, before, show = String) {
  if (now === 0 && before > 0) return <Chip tone="low">vs {show(before)} last week</Chip>;
  const t = trend(now, before);
  if (!t) return null;
  const [text, tone] = TREND_CHIP[t];
  return <Chip tone={tone}>{text}</Chip>;
}

// The Workout tab's "This week" card: "This week · X sessions", a dot per day (a filled cyan
// dot with the first letter of that day's workout, a ring on today), three stat tiles
// compared with last week, and a row per plan showing whether it's been done this week
// (tap to edit it).
export default function GymWeek({ gym, todayIso, gymActions }) {
  const s = weekSummary(gym.logs, gym.plans, todayIso);
  // The plan open for editing, or null.
  const [editing, setEditing] = useState(null);
  // Best bench as shown: on a new PR it counts up to the new number and the chip pops
  // (only while the card is open, never on first paint).
  const [bench, setBench] = useState(s.bestBench);
  const lastBench = useRef(s.bestBench);
  const benchChip = useRef(null);
  useEffect(() => {
    const before = lastBench.current;
    lastBench.current = s.bestBench;
    if (s.benchPR && s.bestBench > before) {
      prPop(benchChip.current, { particles: false });
      return countUp(before || 0, s.bestBench, setBench);
    }
    setBench(s.bestBench);
    return undefined;
  }, [s.bestBench, s.benchPR]);

  return (
    <>
      <section className="gym-week-card" aria-labelledby="gym-week-title">
        <h2 id="gym-week-title" className="gym-week-title">
          This week · {s.sessions} {s.sessions === 1 ? "session" : "sessions"}
        </h2>

        <ol className="gym-dots" aria-label="Workouts each day this week">
          {s.days.map(({ date, sets, letter }) => {
            const day = dayLabel(date);
            const today = date === todayIso;
            const trained = sets > 0;
            return (
              <li
                key={date}
                className={`gym-dot-col${today ? " is-today" : ""}${trained ? " is-trained" : ""}`}
              >
                <span className="gym-dot" aria-hidden="true">
                  {letter}
                </span>
                <span className="gym-dot-day" aria-hidden="true">
                  {day[0]}
                </span>
                <span className="visually-hidden">
                  {DAY_NAMES[day]}
                  {today ? " (today)" : ""}: {trained ? `${sets} ${sets === 1 ? "set" : "sets"}` : "rest"}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="gym-tiles">
          <Tile value={s.sets} label="Sets logged" chip={trendChip(s.sets, s.lastSets)} />
          <Tile
            value={s.bestBench ? bench || s.bestBench : "—"}
            unit={s.bestBench ? "lbs" : null}
            label="Best bench"
            chip={
              s.bestBench ? (
                s.benchPR ? (
                  <Chip ref={benchChip} tone="good">
                    PR
                  </Chip>
                ) : (
                  <Chip tone="low">All-time</Chip>
                )
              ) : null
            }
          />
          <Tile
            value={shortNumber(s.volume)}
            unit="lbs"
            label="Total volume"
            chip={trendChip(s.volume, s.lastVolume, (n) => `${shortNumber(n)} lbs`)}
          />
        </div>

        {gym.plans.length > 0 ? (
          <ul className="gym-plan-rows" aria-label="Plans this week">
            {gym.plans.map((p) => {
              const done = s.donePlanIds.has(p.id);
              return (
                <li key={p.id}>
                  <button type="button" className="gym-plan-row" onClick={() => setEditing(p)}>
                    <span className="gym-plan-row-name">{p.name}</span>
                    <Chip tone={done ? "good" : "low"}>{done ? "Done" : "Not yet"}</Chip>
                    <span className="gym-plan-row-arrow" aria-hidden="true">
                      ›
                    </span>
                    <span className="gym-plan-row-bar meter" aria-hidden="true">
                      <span style={{ width: done ? "100%" : "0%" }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="gym-week-empty">No workout plans yet.</p>
        )}
      </section>

      {editing && (
        <PlanSheet
          key={editing.id}
          plan={editing}
          gym={gym}
          onSave={gymActions.savePlan}
          onDelete={gymActions.deletePlan}
          onAddExercise={gymActions.addExercise}
          onForgetExercise={gymActions.forgetLift}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
