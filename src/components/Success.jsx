import { useCallback, useEffect, useRef, useState } from "react";

// A button's short success state ("✓ Logged", "✓ Saved"): call flash() after the action
// worked; `shown` is true for `ms`, then the button goes back. The button stays usable.
export function useSuccess(ms = 900) {
  const [shown, setShown] = useState(false);
  // Goes up with every success, so a second one restarts the check drawing in.
  const [run, setRun] = useState(0);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback(() => {
    clearTimeout(timer.current);
    setShown(true);
    setRun((n) => n + 1);
    timer.current = setTimeout(() => setShown(false), ms);
  }, [ms]);
  return { shown, run, flash };
}

// The label inside the button: the usual text, or the check and the done text. Both sit in
// the same spot so the button keeps its size; the check wipes in from the left.
// run: from useSuccess, restarts the check on each success.
export default function SuccessLabel({ shown, run = 0, label, done }) {
  return (
    <span className={`success-swap${shown ? " is-success" : ""}`}>
      <span className="success-normal" aria-hidden={shown || undefined}>
        {label}
      </span>
      <span key={run} className="success-done" aria-hidden={!shown || undefined}>
        <span className="success-check" aria-hidden="true">
          <span className="success-check-inner">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        </span>
        {done}
      </span>
    </span>
  );
}
