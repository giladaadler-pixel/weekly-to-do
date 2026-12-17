// Shared helpers for the app's micro-interactions. Timings and easings live in CSS
// variables (--motion-*, --ease-*, see App.css) so CSS and these scripts stay in step.
// Everything here animates transform/opacity only and steps aside under reduced motion.

export function reducedMotion(win = typeof window === "undefined" ? undefined : window) {
  return Boolean(win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

// A CSS time variable ("250ms", "0.3s") in milliseconds, or the fallback.
export function cssMs(name, fallback) {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return fallback;
    return raw.endsWith("ms") ? n : raw.endsWith("s") ? n * 1000 : n;
  } catch {
    return fallback;
  }
}

// A CSS variable's value (an easing), or the fallback.
export function cssValue(name, fallback) {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  } catch {
    return fallback;
  }
}

// Element.animate where the browser has it (not in tests); resolves when it ends.
export function play(el, frames, options) {
  if (!el || typeof el.animate !== "function") return Promise.resolve();
  return el.animate(frames, options).finished.catch(() => {});
}

// Re-adds a class so its CSS animation plays again, and takes it off when done.
export function restartClass(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  el.addEventListener("animationend", () => el.classList.remove(className), { once: true });
}

// A small horizontal shake for a field that can't be submitted. With reduced motion the
// red border (aria-invalid) alone says it.
export function shake(...els) {
  if (reducedMotion()) return;
  for (const el of els.flat().filter(Boolean)) restartClass(el, "fx-shake");
}

// A form that couldn't submit: shake each invalid field (restarting the shake on every
// try) and move focus to the first one. Their red border comes from aria-invalid.
export function failFields(...els) {
  const fields = els.flat().filter(Boolean);
  shake(fields);
  fields[0]?.focus?.();
}

// The "PR" chip pops (scale up and back with a little overshoot) and a few soft
// white/mint particles burst out of it once (particles: false for the pop alone).
export function prPop(chip, { particles = true } = {}) {
  if (!chip) return;
  if (reducedMotion()) return;
  restartClass(chip, "fx-pop");
  if (!particles) return;
  const r = chip.getBoundingClientRect();
  const burst = document.createElement("div");
  burst.className = "fx-burst fx-pr-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${r.left + r.width / 2}px`;
  burst.style.top = `${r.top + r.height / 2}px`;
  const count = 7;
  const offset = Math.random() * Math.PI;
  for (let i = 0; i < count; i++) {
    const angle = offset + (i / count) * 2 * Math.PI;
    const dist = 20 + Math.random() * 12;
    const p = document.createElement("span");
    p.className = "fx-pr-particle";
    p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    p.style.background = i % 2 ? "var(--orb-mint)" : "#ffffff";
    burst.append(p);
  }
  document.body.append(burst);
  setTimeout(() => burst.remove(), 700);
}

// Counts a number up from `from` to `to`, calling onFrame(n) with whole numbers (and the
// exact `to` last). Instant with reduced motion. Returns a cancel function.
export function countUp(from, to, onFrame, ms = 600) {
  if (reducedMotion() || typeof requestAnimationFrame !== "function" || !(to > from)) {
    onFrame(to);
    return () => {};
  }
  let raf = 0;
  // Timed from the first frame's own clock, so frame times and start always match.
  let start = null;
  function step(t) {
    start ??= t;
    const k = Math.min(1, (t - start) / ms);
    const eased = 1 - (1 - k) ** 3;
    onFrame(k >= 1 ? to : Math.round(from + (to - from) * eased));
    if (k < 1) raf = requestAnimationFrame(step);
  }
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

// Where an element sits inside a positioned container, from layout (offsets), so a
// press scale or a bounce on the element doesn't throw the numbers off.
export function offsetWithin(el, box) {
  let x = 0;
  let y = 0;
  let n = el;
  while (n && n !== box) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

// Short buzz on success where the phone supports it.
export function buzz() {
  try {
    navigator.vibrate?.(10);
  } catch {
    // Not supported: nothing to do.
  }
}
