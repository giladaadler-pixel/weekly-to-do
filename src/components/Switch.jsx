import { useEffect, useRef } from "react";
import { restartClass } from "../lib/motion.js";

// The on/off switch drawn inside a toggle row. The knob slides with a springy landing
// (CSS transition on transform) and squashes a little on the way (a class played when
// `on` changes, never on first paint).
export default function Switch({ on }) {
  const knob = useRef(null);
  const was = useRef(on);
  useEffect(() => {
    if (was.current !== on) restartClass(knob.current, "is-squashing");
    was.current = on;
  }, [on]);
  return (
    <span className={`switch${on ? " on" : ""}`} aria-hidden="true">
      <span ref={knob} className="switch-knob" />
    </span>
  );
}
