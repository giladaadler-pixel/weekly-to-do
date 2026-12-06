import { useState } from "react";
import { dayLabel } from "../lib/dates.js";
import { formatClock } from "../lib/restTimer.js";
import { shortNumber, trend, weekSummary } from "../lib/gymWeek.js";
import Icon from "./Icons.jsx";
import PlanSheet from "./PlanSheet.jsx";

const DAY_NAMES = { Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };
const TREND_CHIP = { up: ["Up", "good"], steady: ["Steady", "ok"], down: ["Down", "low"] };
// Shortest bar, so its number still fits inside it.
const MIN_BAR = 22;

function Chip({ tone, children }) {
  return <span className={`gym-chip gym-chip--${tone}`}>{children}</span>;
}

function Tile({ value, unit, label, chip }) {
  return (
    <div className="gym-tile">
      <span className="gym-tile-arrow" aria-hidden="true">
        ›
      </span>
      <span className="gym-tile-value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
      <span className="gym-tile-label">{label}</span>
      {chip}
    </div>
  );
}

function trendChip(now, before) {
  const t = trend(now, before);
  if (!t) return null;
  const [text, tone] = TREND_CHIP[t];
  return <Chip tone={tone}>{text}</Chip>;
}

// The top of the Workout tab: sessions this week, a bar per day (sets logged), a small
// Start gym session pill, then the "This week" card — four stat tiles compared with last
// week, and a row per plan showing whether it's been done this week (tap to edit it).
// onStart opens Choose your workout, like the header button. active: a session is on.
export default function GymWeek({ gym, todayIso, gymActions, restLength, active, onStart }) {
  const s = weekSummary(gym.logs, gym.plans, todayIso);
  const tallest = Math.max(1, ...s.days.map((d) => d.sets));
  // The plan open for editing, or null.
  const [editing, setEditing] = useState(null);

  return (
    <>
      <section className="gym-hero" aria-label="This week's training">
        <p className="gym-hero-number">
          <span className="gym-hero-value">{s.sessions}</span>
          <span className="gym-hero-label">Sessions this week</span>
        </p>

        <ol className="gym-bars" aria-label="Sets logged each day this week">
          {s.days.map(({ date, sets }) => {
            const day = dayLabel(date);
            const today = date === todayIso;
            return (
              <li key={date} className={`gym-bar-col${today ? " is-today" : ""}`}>
                <span className="gym-bar-track">
                  {sets > 0 && (
                    <span
                      className="gym-bar"
                      style={{ height: `max(${MIN_BAR}px, ${Math.round((sets / tallest) * 100)}%)` }}
                      aria-hidden="true"
                    >
                      {sets}
                    </span>
                  )}
                </span>
                <span className="gym-bar-day" aria-hidden="true">
                  {day[0]}
                </span>
                <span className="visually-hidden">
                  {DAY_NAMES[day]}
                  {today ? " (today)" : ""}: {sets} {sets === 1 ? "set" : "sets"}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="gym-hero-action">
          {active ? (
            <span className="gym-pill is-on" role="status">
              <span className="gym-pill-dot" aria-hidden="true" />
              Session in progress
            </span>
          ) : (
            <button type="button" className="gym-pill" onClick={onStart}>
              <Icon name="next" size={12} />
              Start gym session
            </button>
          )}
        </div>
      </section>

      <section className="gym-week-card" aria-labelledby="gym-week-title">
        <h2 id="gym-week-title" className="gym-week-title">
          This week
        </h2>
        <div className="gym-tiles">
          <Tile value={s.sets} label="Sets logged" chip={trendChip(s.sets, s.lastSets)} />
          <Tile
            value={s.bestBench ? s.bestBench : "—"}
            unit={s.bestBench ? "lbs" : null}
            label="Best bench"
            chip={s.bestBench ? s.benchPR ? <Chip tone="good">PR</Chip> : <Chip tone="low">All-time</Chip> : null}
          />
          <Tile
            value={shortNumber(s.volume)}
            unit="lbs"
            label="Total volume"
            chip={trendChip(s.volume, s.lastVolume)}
          />
          <Tile value={formatClock(restLength)} label="Rest timer" />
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
                    <span className="gym-plan-row-bar" aria-hidden="true">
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
