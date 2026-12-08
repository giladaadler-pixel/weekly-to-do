import { useLayoutEffect, useRef, useState } from "react";

// Slide speed in px per second: the same whatever the number of goals.
export const TICKER_SPEED = 32;

// "Bench press → 225 lbs"
export const goalLabel = (g) => `${g.lift} → ${g.target} lbs`;

// The strength goals sliding right to left in a seamless loop, in the fixed band between the
// settings gear and the profile picture (every page). Not interactive. The moving text is two
// identical halves; the CSS animation moves the track left by one half, so the loop has no
// jump. A half repeats the goals enough times to be wider than the band, so a short list
// never leaves a gap. Duration = half width / speed. Reduced motion: no animation, the goals
// once, cut off with an ellipsis (CSS). No goals: nothing at all.
export default function GoalsTicker({ goals }) {
  const band = useRef(null);
  const unit = useRef(null);
  const [repeat, setRepeat] = useState(1);
  const [duration, setDuration] = useState(20);
  const labels = goals.map(goalLabel);
  const text = labels.join(" · ");

  useLayoutEffect(() => {
    if (!labels.length) return undefined;
    function measure() {
      const unitWidth = unit.current?.getBoundingClientRect().width ?? 0;
      const bandWidth = band.current?.querySelector(".ticker-window")?.getBoundingClientRect().width ?? 0;
      if (!unitWidth) return;
      const times = Math.max(1, Math.ceil(bandWidth / unitWidth));
      setRepeat(times);
      setDuration((unitWidth * times) / TICKER_SPEED);
    }
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(band.current);
    // The system font may still be loading on the first measure.
    document.fonts?.ready.then(measure);
    return () => observer?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!labels.length) return null;

  // One pass through the goals, each followed by a dot, so copies join up evenly.
  const pass = (key, ref) => (
    <span key={key} ref={ref} className="ticker-unit">
      {labels.map((l, i) => (
        <span key={i} className="ticker-item">
          {l}
          <span className="ticker-dot">·</span>
        </span>
      ))}
    </span>
  );
  const half = (h) => (
    <span key={h} className="ticker-half">
      {Array.from({ length: repeat }, (_, i) => pass(`${h}-${i}`, h === 0 && i === 0 ? unit : undefined))}
    </span>
  );

  return (
    <div ref={band} className="goals-ticker">
      <span className="visually-hidden">Strength goals: {text}</span>
      <div className="ticker-window" aria-hidden="true">
        <div className="ticker-track" style={{ "--ticker-duration": `${duration}s` }}>
          {half(0)}
          {half(1)}
        </div>
      </div>
    </div>
  );
}
