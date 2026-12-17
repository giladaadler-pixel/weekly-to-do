import { useMemo } from "react";
import { REST_PRESETS, MIN_REST, MAX_REST, formatClock, isRunning, isPaused } from "../lib/restTimer.js";

// Rest timer between sets. Full size on the Gym page; `compact` is the strip shown on
// the Week page while a gym session is on.
// actions: { start, pause, reset, setDuration(secs) }
// title: the session's plan name for the Week strip ("Push day · 1:12").
export default function RestTimer({ session, left, actions, compact = false, onOpenGym, title }) {
  const running = isRunning(session);
  const paused = isPaused(session);
  const done = !running && !paused && session.doneAt != null;
  const pct = running || paused ? Math.round(((session.duration - left) / session.duration) * 100) : done ? 100 : 0;
  const state = running ? "running" : paused ? "paused" : done ? "done" : "idle";

  // While running, the fill sweeps on its own (a CSS animation from where the rest is now
  // to the end); paused or with reduced motion it sits at --pct.
  const sweep = useMemo(() => {
    if (!running) return null;
    const total = session.duration * 1000;
    const startedAt = session.endsAt - total;
    return { animationDuration: `${total}ms`, animationDelay: `${Math.min(0, startedAt - Date.now())}ms` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, session.endsAt, session.duration]);

  // The button is the progress bar: "Start rest", then the countdown inside it while it
  // runs (tap to pause) or is paused (tap to resume). At the end it turns back into
  // "Start rest" with a soft pulse.
  const mainButton = (
    <button
      type="button"
      className={`accent-button rest-pill is-${state}`}
      onClick={running ? actions.pause : actions.start}
      aria-label={running ? `Pause rest, ${formatClock(left)} left` : paused ? `Resume rest, ${formatClock(left)} left` : undefined}
      style={{ "--pct": pct / 100 }}
    >
      <span className="rest-pill-track" aria-hidden="true">
        <span className="rest-pill-fill" style={sweep ?? undefined} />
      </span>
      {running || paused ? (
        <span className="rest-pill-text">
          <span className="rest-pill-action">{running ? "Pause" : "Resume"}</span>
          <span className="rest-pill-time num">{formatClock(left)}</span>
        </span>
      ) : (
        <span className="rest-pill-text">Start rest</span>
      )}
    </button>
  );

  const clock = (
    <span className="rest-clock num" role="timer" aria-live="off">
      {done ? "Rest over" : formatClock(left)}
    </span>
  );

  if (compact) {
    return (
      <section className={`panel rest-timer rest-timer--compact is-${state}`} aria-label="Gym session rest timer">
        <span className="kicker accent">{title ? `${title} ·` : "Gym session"}</span>
        {clock}
        <div className="rest-actions">
          {mainButton}
          <button type="button" className="ghost-button bordered" onClick={actions.reset}>
            Reset
          </button>
          {onOpenGym && (
            <button type="button" className="ghost-button bordered" onClick={onOpenGym}>
              Open gym
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className={`panel rest-timer is-${state}`} aria-labelledby="rest-timer-title">
      <h2 id="rest-timer-title" className="kicker accent">
        Rest timer
      </h2>
      {clock}
      <div className="rest-actions">
        {mainButton}
        <button type="button" className="ghost-button bordered" onClick={actions.reset}>
          Reset
        </button>
      </div>
      <div className="rest-length">
        <span className="muted small-text">Rest length</span>
        <div className="rest-length-row">
          <button
            type="button"
            className="square-button small"
            onClick={() => actions.setDuration(session.duration - 15)}
            disabled={session.duration <= MIN_REST}
            aria-label="15 seconds shorter"
          >
            −
          </button>
          <span className="num rest-length-value">{formatClock(session.duration)}</span>
          <button
            type="button"
            className="square-button small"
            onClick={() => actions.setDuration(session.duration + 15)}
            disabled={session.duration >= MAX_REST}
            aria-label="15 seconds longer"
          >
            +
          </button>
        </div>
        <div className="rest-presets">
          {REST_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`rest-preset num${p === session.duration ? " selected" : ""}`}
              aria-pressed={p === session.duration}
              onClick={() => actions.setDuration(p)}
            >
              {formatClock(p)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
