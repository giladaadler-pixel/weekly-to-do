import { useEffect, useRef, useState } from "react";
import { buzz } from "../lib/motion.js";

const HINT_MS = 1600;

// Hold to confirm, in place of "Are you sure?" popups. Press and hold (finger, mouse, or
// Enter/Space) for `duration` ms and onConfirm runs; letting go early, sliding off, or the
// page starting to scroll cancels it and the fill drains back. A short tap shows `hint`
// ("Hold to delete") above the button for a moment.
// Returns { holding, hint, props }: spread props on the <button>, and put a <HoldFill> or
// <HoldRing> (and <HoldHint>) where the fill should show.
export function useHold({ duration = 800, onConfirm }) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef(null);
  const hintTimer = useRef(null);
  const confirm = useRef(onConfirm);
  confirm.current = onConfirm;

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(hintTimer.current);
    },
    [],
  );

  function start() {
    if (timer.current) return;
    clearTimeout(hintTimer.current);
    setHint(false);
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      buzz();
      confirm.current();
    }, duration);
  }

  // Let go before the end: cancel, and (for a tap or an early release) show the hint.
  function stop(showHint) {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    if (showHint) {
      setHint(true);
      clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(false), HINT_MS);
    }
  }

  const isKey = (e) => e.key === "Enter" || e.key === " ";

  const props = {
    onPointerDown(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // Touch captures the pointer to the button; let go of it so sliding off cancels.
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      start();
    },
    onPointerUp: () => stop(true),
    onPointerLeave: () => stop(false),
    onPointerCancel: () => stop(false),
    onKeyDown(e) {
      if (!isKey(e)) return;
      e.preventDefault();
      if (!e.repeat) start();
    },
    onKeyUp(e) {
      if (!isKey(e)) return;
      e.preventDefault();
      stop(true);
    },
    onBlur: () => stop(false),
    onContextMenu: (e) => e.preventDefault(),
    "data-holding": holding || undefined,
    "aria-description": "Press and hold to confirm",
    style: { "--hold-ms": `${duration}ms` },
  };

  return { holding, hint, props };
}

// The fill that sweeps left to right while holding (drop it in a positioned box).
export function HoldFill() {
  return (
    <span className="hold-fill-clip" aria-hidden="true">
      <span className="hold-fill" />
    </span>
  );
}

// A ring that draws around a round face while holding (two halves, rotated: transform only).
export function HoldRing() {
  return (
    <span className="hold-ring" aria-hidden="true">
      <span className="hold-ring-half hold-ring-right">
        <span className="hold-ring-arc" />
      </span>
      <span className="hold-ring-half hold-ring-left">
        <span className="hold-ring-arc" />
      </span>
    </span>
  );
}

// The small "Hold to delete" bubble above the button.
export function HoldHint({ shown, children }) {
  return (
    <span className={`hold-hint${shown ? " is-shown" : ""}`} aria-hidden="true">
      {children}
    </span>
  );
}

// A ready-made hold-to-confirm button whose background fills left to right.
// Other props go on the <button> (className, aria-label…).
export default function HoldButton({ onConfirm, duration = 800, hint = "Hold to delete", className = "", children, ...rest }) {
  const hold = useHold({ duration, onConfirm });
  return (
    <button type="button" {...rest} {...hold.props} className={`hold-button ${className}`}>
      <HoldFill />
      <span className="hold-label">{children}</span>
      <HoldHint shown={hold.hint}>{hint}</HoldHint>
    </button>
  );
}
