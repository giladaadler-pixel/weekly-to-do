import { useEffect, useState } from "react";

// How long a Reveal takes to slide open or shut (matches .log-reveal in App.css).
export const REVEAL_MS = 280;

// Content that slides down into view when open and back up when not (height and fade;
// instant with reduced motion). Closed, it's inert: nothing inside can be focused, clicked
// or reached by Tab. Inside a flex column with a 1.1rem gap (like the Log a set card), the
// closed state also cancels its gap. Once open, it stops clipping so glows and focus rings show.
export default function Reveal({ open, children }) {
  const [settled, setSettled] = useState(open);
  useEffect(() => {
    if (!open) {
      setSettled(false);
      return undefined;
    }
    const t = setTimeout(() => setSettled(true), REVEAL_MS);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <div
      className={`log-reveal${open ? " is-open" : ""}${open && settled ? " is-settled" : ""}`}
      inert={open ? undefined : ""}
    >
      <div className="log-reveal-inner">{children}</div>
    </div>
  );
}
