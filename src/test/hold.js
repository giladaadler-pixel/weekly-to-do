import { act } from "react";
import { vi } from "vitest";

// Press and hold a hold-to-confirm button for `ms` (on fake timers), then let go.
export function hold(el, ms = 1000) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    act(() => el.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    act(() => vi.advanceTimersByTime(ms));
    act(() => el.dispatchEvent(new Event("pointerup", { bubbles: true })));
  } finally {
    vi.useRealTimers();
  }
}

// A quick tap: press and let go at once (shows the "Hold to …" hint, confirms nothing).
export function tap(el) {
  act(() => el.dispatchEvent(new Event("pointerdown", { bubbles: true })));
  act(() => el.dispatchEvent(new Event("pointerup", { bubbles: true })));
}
