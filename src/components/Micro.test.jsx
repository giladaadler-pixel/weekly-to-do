import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import HoldButton from "./HoldButton.jsx";
import Switch from "./Switch.jsx";
import SuccessLabel from "./Success.jsx";
import { countUp, cssMs, shake } from "../lib/motion.js";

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

const key = (el, type, k, extra = {}) =>
  act(() => el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...extra })));

describe("HoldButton", () => {
  it("confirms after holding Enter or Space, not on a click or a short press", () => {
    const onConfirm = vi.fn();
    act(() => root.render(<HoldButton onConfirm={onConfirm} aria-label="Delete">x</HoldButton>));
    const b = container.querySelector("button");
    expect(b.getAttribute("aria-description")).toBe("Press and hold to confirm");
    act(() => b.click());
    expect(onConfirm).not.toHaveBeenCalled();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    key(b, "keydown", "Enter");
    expect(b.hasAttribute("data-holding")).toBe(true);
    act(() => vi.advanceTimersByTime(300));
    key(b, "keyup", "Enter");
    expect(b.hasAttribute("data-holding")).toBe(false);
    expect(b.querySelector(".hold-hint").className).toContain("is-shown");
    expect(onConfirm).not.toHaveBeenCalled();
    key(b, "keydown", " ");
    key(b, "keydown", " ", { repeat: true });
    act(() => vi.advanceTimersByTime(800));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("cancels when the finger slides off", () => {
    const onConfirm = vi.fn();
    act(() => root.render(<HoldButton onConfirm={onConfirm}>x</HoldButton>));
    const b = container.querySelector("button");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    act(() => b.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    act(() => b.dispatchEvent(new Event("pointerout", { bubbles: true })));
    act(() => b.dispatchEvent(new Event("pointerleave", { bubbles: false })));
    act(() => vi.advanceTimersByTime(1000));
    expect(onConfirm).not.toHaveBeenCalled();
    // Sliding off shows no hint (only letting go on the button does).
    expect(b.querySelector(".hold-hint").className).not.toContain("is-shown");
  });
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
  it("shake adds the shake class", () => {
    const el = document.createElement("input");
    shake(el);
    expect(el.classList.contains("fx-shake")).toBe(true);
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
