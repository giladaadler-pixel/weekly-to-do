import { useEffect, useLayoutEffect, useRef } from "react";
import { cssMs, cssValue, offsetWithin, reducedMotion } from "../lib/motion.js";

// One highlight that glides (transform only) to the active item inside a positioned
// container and takes its size: FLIP from the old box to the new one. No animation on the
// first paint, on resize, or with reduced motion.
// box: ref to the container. selector: finds the active item in it. deps: when to re-place.
export default function Glider({ box, selector, deps, className }) {
  const glider = useRef(null);
  const last = useRef(null);

  function place(animate) {
    const container = box.current;
    const g = glider.current;
    if (!container || !g) return;
    const el = container.querySelector(selector);
    if (!el) {
      g.style.opacity = "0";
      last.current = null;
      return;
    }
    const r = offsetWithin(el, container);
    const prev = last.current;
    last.current = r;
    const to = `translate(${r.x}px, ${r.y}px)`;
    g.style.width = `${r.w}px`;
    g.style.height = `${r.h}px`;
    g.style.transform = to;
    g.style.opacity = "1";
    const moved = prev && (prev.x !== r.x || prev.y !== r.y || prev.w !== r.w || prev.h !== r.h);
    if (!animate || !moved || reducedMotion() || typeof g.animate !== "function" || !r.w || !r.h) return;
    g.animate(
      [{ transform: `translate(${prev.x}px, ${prev.y}px) scale(${prev.w / r.w}, ${prev.h / r.h})` }, { transform: to }],
      { duration: cssMs("--motion-base", 280), easing: cssValue("--ease-out", "cubic-bezier(0.2, 0.8, 0.2, 1)") },
    );
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => place(true), deps);

  useEffect(() => {
    const container = box.current;
    if (!container) return undefined;
    const onResize = () => place(false);
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(onResize) : null;
    ro?.observe(container);
    // Web fonts can change the tabs' widths after the first paint.
    document.fonts?.ready?.then(onResize).catch(() => {});
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <span ref={glider} className={`glider ${className}`} aria-hidden="true" />;
}
