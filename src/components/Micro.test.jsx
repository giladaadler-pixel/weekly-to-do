import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import Switch from "./Switch.jsx";
import SuccessLabel from "./Success.jsx";
import { countUp, cssMs, failFields, shake } from "../lib/motion.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  container.remove();
});

describe("Switch", () => {
  it("squashes the knob when it flips, never on first paint", () => {
    act(() => root.render(<Switch on={false} />));
    const knob = container.querySelector(".switch-knob");
    expect(knob.classList.contains("is-squashing")).toBe(false);
    act(() => root.render(<Switch on />));
    expect(container.querySelector(".switch").classList.contains("on")).toBe(true);
    expect(knob.classList.contains("is-squashing")).toBe(true);
  });
});

describe("SuccessLabel", () => {
  it("keeps both labels in place and marks the shown one", () => {
    act(() => root.render(<SuccessLabel shown={false} label="Log set" done="Logged" />));
    expect(container.querySelector(".success-done").getAttribute("aria-hidden")).toBe("true");
    act(() => root.render(<SuccessLabel shown label="Log set" done="Logged" />));
    expect(container.querySelector(".success-swap").className).toContain("is-success");
    expect(container.querySelector(".success-normal").getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".success-done").hasAttribute("aria-hidden")).toBe(false);
  });
});

describe("motion helpers", () => {
  it("shake adds the shake class, and replays on every call", () => {
    const el = document.createElement("input");
    shake(el);
    expect(el.classList.contains("fx-shake")).toBe(true);
    const remove = vi.spyOn(el.classList, "remove");
    shake(el);
    expect(remove).toHaveBeenCalledWith("fx-shake");
    expect(el.classList.contains("fx-shake")).toBe(true);
  });

  it("failFields shakes every field and focuses the first", () => {
    const a = document.createElement("input");
    const b = document.createElement("input");
    container.append(a, b);
    failFields(false, a, null, b);
    expect(a.classList.contains("fx-shake") && b.classList.contains("fx-shake")).toBe(true);
    expect(document.activeElement).toBe(a);
  });

  it("countUp lands on the final number", () => {
    const frames = [];
    countUp(100, 135, (n) => frames.push(n));
    // jsdom has requestAnimationFrame, so this runs over frames; the first call is sync-free.
    return new Promise((resolve) => setTimeout(resolve, 700)).then(() => {
      expect(frames.at(-1)).toBe(135);
      expect(frames.every((n) => n >= 100 && n <= 135)).toBe(true);
    });
  });

  it("cssMs reads ms and s, with a fallback", () => {
    document.documentElement.style.setProperty("--t1", "250ms");
    document.documentElement.style.setProperty("--t2", "0.4s");
    expect(cssMs("--t1", 1)).toBe(250);
    expect(cssMs("--t2", 1)).toBe(400);
    expect(cssMs("--nope", 7)).toBe(7);
  });
});
